// Device alert rules — persistence and evaluation entry points.
//
// The rule table is the human's declaration of what deserves attention.
// Evaluation is pure (`alert-rules.ts`); this file only fetches state, hands
// it to the planner, and emits the result onto the event spine where the
// decay-subscription contract already provides deduping and retries.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdmin } from "./helpers";
import {
  isAlertTrigger,
  rowsToRules,
  validateAlertRule,
  type AlertRuleRow,
  type AlertTrigger,
} from "./alert-rules";
import { isPolicyKind, resolvePolicies, type LivenessPolicyRow, type PolicyKind } from "./thresholds";
import type { DeviceRow } from "../types";

const TABLE = "device_alert_rules";

/** Staff-readable: every configured rule, newest first. */
export const listDeviceAlertRules = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any)
      .from(TABLE)
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as AlertRuleRow[];
    const { data: profiles } = await (context.supabase as any)
      .from("profiles")
      .select("id, full_name");

    return {
      rows,
      rules: rowsToRules(rows),
      operators: ((profiles ?? []) as { id: string; full_name: string | null }[]).map((p) => ({
        id: p.id,
        name: p.full_name ?? "Unnamed operator",
      })),
    };
  });

interface SaveRuleInput {
  id?: string | null;
  name: string;
  enabled?: boolean;
  trigger: string;
  kind?: string | null;
  minDurationSeconds: number;
  minOverdueFactor?: number | null;
  subscriberUserIds: string[];
}

/** Admin-only: create or update one rule. Validated here and by CHECKs. */
export const saveDeviceAlertRule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: SaveRuleInput) => {
    const factorRaw = i?.minOverdueFactor;
    const candidate = {
      name: (i?.name ?? "").trim(),
      trigger: i?.trigger,
      kind: i?.kind === null || i?.kind === undefined || i.kind === "" ? null : i.kind,
      minDurationSeconds: Number(i?.minDurationSeconds),
      minOverdueFactor:
        factorRaw === null || factorRaw === undefined || (factorRaw as unknown) === ""
          ? null
          : Number(factorRaw),
      subscriberUserIds: Array.isArray(i?.subscriberUserIds) ? i.subscriberUserIds : [],
    };
    const messages = Object.values(validateAlertRule(candidate));
    if (messages.length > 0) throw new Error(messages.join(" "));
    return {
      id: i?.id ?? null,
      enabled: i?.enabled !== false,
      ...candidate,
      trigger: candidate.trigger as AlertTrigger,
      kind: candidate.kind as PolicyKind | null,
    };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const payload = {
      name: data.name,
      enabled: data.enabled,
      trigger: data.trigger,
      kind: data.kind,
      min_duration_seconds: data.minDurationSeconds,
      min_overdue_factor: data.minOverdueFactor,
      subscriber_user_ids: data.subscriberUserIds,
    };

    const query = data.id
      ? (supabaseAdmin as any).from(TABLE).update(payload).eq("id", data.id)
      : (supabaseAdmin as any).from(TABLE).insert({ ...payload, created_by: context.userId });

    const { data: row, error } = await query.select("*").maybeSingle();
    if (error) throw new Error(error.message);
    return { row: row as AlertRuleRow | null };
  });

/** Admin-only: flip a rule on or off without editing it. */
export const setDeviceAlertRuleEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string; enabled: boolean }) => {
    if (!i?.id) throw new Error("Rule id required");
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

/** Admin-only: remove a rule. History of alerts it raised stays on the spine. */
export const deleteDeviceAlertRule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => {
    if (!i?.id) throw new Error("Rule id required");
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
 * Evaluate the fleet against every enabled rule and raise what is owed.
 *
 * `dryRun` returns the plan without emitting — the console uses it to show an
 * operator exactly who would be notified before a rule is switched on.
 */
export const evaluateDeviceAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i?: { dryRun?: boolean } | null) => ({ dryRun: Boolean(i?.dryRun) }))
  .handler(async ({ data, context }) => {
    const [devicesRes, rulesRes, policyRes] = await Promise.all([
      (context.supabase as any).from("devices").select("*"),
      (context.supabase as any).from(TABLE).select("*").eq("enabled", true),
      (context.supabase as any).from("device_liveness_policies").select("*"),
    ]);
    if (devicesRes.error) throw new Error(devicesRes.error.message);
    if (rulesRes.error) throw new Error(rulesRes.error.message);

    const devices = (devicesRes.data ?? []) as unknown as DeviceRow[];
    const rules = rowsToRules((rulesRes.data ?? []) as AlertRuleRow[]);
    const policies = resolvePolicies((policyRes.data ?? []) as LivenessPolicyRow[]);

    const { planDeviceAlerts, alertToEvent } = await import("./alert-rules");
    const planned = planDeviceAlerts(devices, rules, { policies, now: new Date() });

    if (data.dryRun || planned.length === 0) {
      return { scanned: devices.length, rules: rules.length, planned: planned.length, emitted: 0, alerts: planned };
    }

    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    const emitted = await adminEmitEvents(planned.map(alertToEvent), { actorUserId: context.userId });
    return { scanned: devices.length, rules: rules.length, planned: planned.length, emitted, alerts: planned };
  });

/** Staff-readable: alerts already raised, newest first. */
export const listDeviceAlertHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i?: { trigger?: string; limit?: number } | null) => ({
    trigger: isAlertTrigger(i?.trigger) ? i!.trigger : null,
    limit: Math.min(Math.max(Number(i?.limit ?? 50), 1), 200),
  }))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await (context.supabase as any)
      .from("system_events")
      .select("id, name, occurred_at, cell_id, payload")
      .eq("name", "device.alert.raised")
      .order("occurred_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);

    const entries = ((rows ?? []) as any[]).filter(
      (r) => !data.trigger || r.payload?.trigger === data.trigger,
    );
    return { entries };
  });

export function isKnownAlertKind(kind: unknown): kind is PolicyKind {
  return isPolicyKind(kind);
}
