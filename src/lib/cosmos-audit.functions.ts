import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  buildAuditTrail,
  type AuditEventRow,
  type AuditGatewayRequestRow,
  type AuditGrantRow,
  type AuditPermissionCheckRow,
} from "./cosmos-audit.server";

export interface AuditTrailInput {
  prefixes: string[];
  subjects: string[];
  domainIds?: string[];
  sinceHours?: number;
  limit?: number;
}

/**
 * The audit trail of one inspected body: recent reads/writes, capability
 * grants against its subjects, and refused access attempts. Read-only.
 */
export const getAuditTrail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: AuditTrailInput) => ({
    prefixes: Array.isArray(input.prefixes) ? input.prefixes.slice(0, 40) : [],
    subjects: Array.isArray(input.subjects) ? input.subjects.slice(0, 60) : [],
    domainIds: Array.isArray(input.domainIds) ? input.domainIds.slice(0, 20) : [],
    sinceHours: Math.min(Math.max(Number(input.sinceHours) || 168, 1), 24 * 365),
    limit: Math.min(Math.max(Number(input.limit) || 60, 1), 200),
  }))
  .handler(async ({ data, context }) => {
    const now = new Date();
    const sinceIso = new Date(
      now.getTime() - data.sinceHours * 3_600_000,
    ).toISOString();
    const db = context.supabase as any;

    let eventsQuery = db
      .from("system_events")
      .select("id, name, pillar, occurred_at, cell_kind, cell_id, actor_user_id")
      .gte("occurred_at", sinceIso)
      .order("occurred_at", { ascending: false })
      .limit(500);

    if (data.prefixes.length > 0) {
      eventsQuery = eventsQuery.or(
        data.prefixes.map((p) => `name.like.${p.replace(/[,)]/g, "")}%`).join(","),
      );
    }
    if (data.domainIds.length > 0) {
      eventsQuery = eventsQuery.in("pillar", data.domainIds);
    }

    const [events, requests, grants, checks] = await Promise.all([
      eventsQuery,
      db
        .from("gateway_requests")
        .select(
          "id, request_id, method, path, verb, subject_kind, allowed, status_code, refusal_reason, refusal_stage, created_at",
        )
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from("gateway_capabilities")
        .select(
          "id, verb, subject_kind, scope, granted_by, expires_at, revoked_at, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(300),
      db
        .from("permission_checks")
        .select(
          "id, actor_id, actor_type, permission_key, entity_type, entity_id, allowed, reason, checked_at",
        )
        .eq("allowed", false)
        .gte("checked_at", sinceIso)
        .order("checked_at", { ascending: false })
        .limit(300),
    ]);

    return buildAuditTrail(
      {
        events: (events.data ?? []) as AuditEventRow[],
        requests: (requests.data ?? []) as AuditGatewayRequestRow[],
        grants: (grants.data ?? []) as AuditGrantRow[],
        checks: (checks.data ?? []) as AuditPermissionCheckRow[],
      },
      { prefixes: data.prefixes, subjects: data.subjects, domains: data.domainIds },
      data.sinceHours,
      data.limit,
      now,
    );
  });
