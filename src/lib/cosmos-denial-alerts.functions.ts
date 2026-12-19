// Denial alert subscriptions — persistence and evaluation entry points.
//
// The subscription table is the human's declaration that refusals against a
// body deserve interruption. Evaluation is pure (`denial-alerts.ts`); this
// file only fetches state, hands it to the planner, and emits the result onto
// the event spine where the subscription contract already provides deduping
// and retries.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  buildAuditTrail,
  type AuditGatewayRequestRow,
  type AuditPermissionCheckRow,
} from "./cosmos-audit.server";
import {
  isDenialSource,
  planDenialAlert,
  rowsToSubscriptions,
  validateDenialAlert,
  type DenialAlertSubscriptionRow,
  type DenialSource,
  type PlannedDenialAlert,
} from "@/modules/cosmos/denial-alerts";

const TABLE = "denial_alert_subscriptions";

async function requireAdmin(supabase: any, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (isAdmin) return;
  const { data: isOwner } = await supabase.rpc("has_role", { _user_id: userId, _role: "owner" });
  if (!isOwner) throw new Error("Forbidden: admin or owner role required");
}

/** Staff-readable: every subscription, newest first, plus notifiable operators. */
export const listDenialAlertSubscriptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any)
      .from(TABLE)
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as DenialAlertSubscriptionRow[];
    const { data: profiles } = await (context.supabase as any)
      .from("profiles")
      .select("id, full_name");

    return {
      rows,
      subscriptions: rowsToSubscriptions(rows),
      operators: ((profiles ?? []) as { id: string; full_name: string | null }[]).map((p) => ({
        id: p.id,
        name: p.full_name ?? "Unnamed operator",
      })),
    };
  });

interface SaveSubscriptionInput {
  id?: string | null;
  name: string;
  enabled?: boolean;
  nodeId: string;
  nodeLabel?: string;
  subjects?: string[];
  prefixes?: string[];
  domains?: string[];
  source?: string | null;
  stage?: string | null;
  thresholdCount: number;
  windowMinutes: number;
  subscriberUserIds: string[];
}

const clean = (v: unknown, max: number) =>
  (Array.isArray(v) ? v : [])
    .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    .slice(0, max);

/** Admin-only: create or update one subscription. */
export const saveDenialAlertSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: SaveSubscriptionInput) => {
    const source =
      i?.source === null || i?.source === undefined || i.source === "" ? null : i.source;
    const stage = i?.stage === null || i?.stage === undefined || i.stage === "" ? null : i.stage;
    const candidate = {
      name: (i?.name ?? "").trim(),
      nodeId: (i?.nodeId ?? "").trim(),
      source,
      stage,
      thresholdCount: Number(i?.thresholdCount),
      windowMinutes: Number(i?.windowMinutes),
      subscriberUserIds: Array.isArray(i?.subscriberUserIds) ? i.subscriberUserIds : [],
    };
    const messages = Object.values(validateDenialAlert(candidate));
    if (messages.length > 0) throw new Error(messages.join(" "));
    return {
      id: i?.id ?? null,
      enabled: i?.enabled !== false,
      nodeLabel: (i?.nodeLabel ?? candidate.nodeId).slice(0, 200),
      subjects: clean(i?.subjects, 60),
      prefixes: clean(i?.prefixes, 40),
      domains: clean(i?.domains, 20),
      ...candidate,
      source: (isDenialSource(source) ? source : null) as DenialSource | null,
    };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const payload = {
      name: data.name,
      enabled: data.enabled,
      node_id: data.nodeId,
      node_label: data.nodeLabel,
      subjects: data.subjects,
      prefixes: data.prefixes,
      domains: data.domains,
      source: data.source,
      stage: data.stage,
      threshold_count: data.thresholdCount,
      window_minutes: data.windowMinutes,
      subscriber_user_ids: data.subscriberUserIds,
    };

    const query = data.id
      ? (supabaseAdmin as any).from(TABLE).update(payload).eq("id", data.id)
      : (supabaseAdmin as any).from(TABLE).insert({ ...payload, created_by: context.userId });

    const { data: row, error } = await query.select("*").maybeSingle();
    if (error) throw new Error(error.message);
    return { row: row as DenialAlertSubscriptionRow | null };
  });

/** Admin-only: pause or resume a subscription without editing it. */
export const setDenialAlertSubscriptionEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string; enabled: boolean }) => {
    if (!i?.id) throw new Error("Subscription id required");
    return { id: i.id, enabled: Boolean(i.enabled) };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any)
      .from(TABLE)
      .update({ enabled: data.enabled })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true, enabled: data.enabled };
  });

/** Admin-only: remove a subscription. Alerts it already raised stay on the spine. */
export const deleteDenialAlertSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => {
    if (!i?.id) throw new Error("Subscription id required");
    return { id: i.id };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).from(TABLE).delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Staff-callable: evaluate every enabled subscription against the refusals of
 * the last window, emit `cosmos.denial.alert.raised` for anything that crosses
 * its threshold, and remember the dedup key so the same burst never repeats.
 */
export const evaluateDenialAlertSubscriptions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase as any;
    const now = new Date();

    const { data: rows, error } = await db.from(TABLE).select("*").eq("enabled", true);
    if (error) throw new Error(error.message);

    const subscriptions = rowsToSubscriptions(rows as DenialAlertSubscriptionRow[]);
    if (subscriptions.length === 0) return { evaluated: 0, raised: [] as PlannedDenialAlert[] };

    const widestMinutes = Math.max(...subscriptions.map((s) => s.windowMinutes));
    const sinceIso = new Date(now.getTime() - widestMinutes * 60_000).toISOString();

    const [requests, checks] = await Promise.all([
      db
        .from("gateway_requests")
        .select(
          "id, request_id, method, path, verb, subject_kind, allowed, status_code, refusal_reason, refusal_stage, created_at",
        )
        .eq("allowed", false)
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: false })
        .limit(1000),
      db
        .from("permission_checks")
        .select(
          "id, actor_id, actor_type, permission_key, entity_type, entity_id, allowed, reason, checked_at",
        )
        .eq("allowed", false)
        .gte("checked_at", sinceIso)
        .order("checked_at", { ascending: false })
        .limit(1000),
    ]);

    const raised: PlannedDenialAlert[] = [];

    for (const sub of subscriptions) {
      const trail = buildAuditTrail(
        {
          events: [],
          requests: (requests.data ?? []) as AuditGatewayRequestRow[],
          grants: [],
          checks: (checks.data ?? []) as AuditPermissionCheckRow[],
        },
        { prefixes: sub.scope.prefixes, subjects: sub.scope.subjects, domains: sub.scope.domains },
        Math.ceil(sub.windowMinutes / 60) + 1,
        1000,
        now,
      );

      const planned = planDenialAlert(sub, trail.denials, { now });
      if (planned) raised.push(planned);
    }

    // Persisting alert state is an admin/owner write; staff evaluation stays read-only.
    const [adminRole, ownerRole] = await Promise.all([
      db.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      db.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
    ]);
    const canPersist =
      (!adminRole.error && adminRole.data === true) || (!ownerRole.error && ownerRole.data === true);

    if (raised.length > 0 && canPersist) {
      const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
      await adminEmitEvents(
        raised.map((alert) => ({
          name: "cosmos.denial.alert.raised" as const,
          pillar: "steward" as const,
          cellKind: "denial_alert_subscription",
          cellId: alert.subscriptionId,
          dedupKey: alert.dedupKey,
          payload: {
            subscription: alert.subscriptionName,
            nodeId: alert.nodeId,
            nodeLabel: alert.nodeLabel,
            matchedCount: alert.matchedCount,
            thresholdCount: alert.thresholdCount,
            windowMinutes: alert.windowMinutes,
            source: alert.source,
            stage: alert.stage,
            latestLabel: alert.latest.label,
            latestReason: alert.latest.reason,
            latestAt: alert.latest.at,
            reasons: alert.reasons,
            subscribers: alert.subscriberUserIds,
          },
        })),
        { actorUserId: context.userId },
      );

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await Promise.all(
        raised.map((alert) =>
          (supabaseAdmin as any)
            .from(TABLE)
            .update({ last_raised_at: now.toISOString(), last_dedup_key: alert.dedupKey })
            .eq("id", alert.subscriptionId),
        ),
      );
    }

    return { evaluated: subscriptions.length, raised };
  });
