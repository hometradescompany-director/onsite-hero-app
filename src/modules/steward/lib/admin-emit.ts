// Steward — internal server-side event emitter.
//
// Single entry point used *inside* other server handlers (document-intake
// commit, property mutations, communications import, Twilio webhook).
// Replaces five copies of `supabaseAdmin.from("system_events").insert(...)`
// scattered across the codebase, all of which previously skipped validation
// and had no dedup. By routing through this module every emission carries:
//
//   - canonical-name warning (free-form still allowed by design)
//   - optional dedup_key so a retried commit cannot double-emit
//   - silent conflict on dedup collision (returns 0 inserted, no throw)
//   - one round trip per call regardless of event count
//
// This file is SERVER-ONLY (imports the service-role client). Do not import
// from any browser-reachable module — use `recordEvent` (client) or the
// public `emitSystemEvent` / `emitSystemEvents` server functions instead.

import type { SystemEventInput } from "../types";
import { isKnownEventName } from "./registry";

export interface AdminEmitOptions {
  actorUserId?: string | null;
  /** Prefix prepended to each event's auto-generated dedup_key. */
  dedupKeyPrefix?: string;
}

export interface AdminEmitEvent extends SystemEventInput {
  /**
   * Explicit dedup key. If omitted and `dedupKeyPrefix` is supplied, the
   * effective key is `${prefix}:${name}:${cellId ?? "_"}`.
   */
  dedupKey?: string;
}

function effectiveDedupKey(e: AdminEmitEvent, prefix?: string): string | null {
  if (e.dedupKey) return e.dedupKey;
  if (!prefix) return null;
  return `${prefix}:${e.name}:${e.cellId ?? "_"}`;
}

/**
 * Emit one or many system events from a server context. Best-effort:
 * a database failure is logged but never throws — events are observability,
 * not a blocking dependency of business writes.
 *
 * Returns the number of rows actually inserted (excluding dedup conflicts).
 */
export async function adminEmitEvents(
  events: AdminEmitEvent[] | AdminEmitEvent,
  options: AdminEmitOptions = {},
): Promise<number> {
  const list = Array.isArray(events) ? events : [events];
  if (!list.length) return 0;

  for (const e of list) {
    if (!e?.name || !e?.pillar) {
      console.warn("[steward.admin] skipping malformed event", e);
      return 0;
    }
    if (!isKnownEventName(e.name)) {
      console.warn(`[steward.admin] unknown event '${e.name}' (pillar=${e.pillar})`);
    }
  }

  const rows = list.map((e) => ({
    name: e.name,
    pillar: e.pillar,
    actor_user_id: options.actorUserId ?? null,
    cell_kind: e.cellKind ?? null,
    cell_id: e.cellId ?? null,
    payload: e.payload ?? {},
    occurred_at: e.occurredAt ?? new Date().toISOString(),
    dedup_key: effectiveDedupKey(e, options.dedupKeyPrefix),
  }));

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // upsert on dedup_key with ignoreDuplicates: rows lacking a dedup_key
    // still insert (null is not unique). Rows whose key already exists are
    // silently skipped — exactly the retry-safety we want.
    const { data, error } = await supabaseAdmin
      .from("system_events")
      .upsert(rows, { onConflict: "dedup_key", ignoreDuplicates: true })
      .select("id");
    if (error) {
      console.warn("[steward.admin] emit failed", error.message);
      return 0;
    }
    return data?.length ?? 0;
  } catch (err) {
    console.warn("[steward.admin] emit threw", err);
    return 0;
  }
}
