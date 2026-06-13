// Steward — recent system events feed (staff only).
//
// Supports filtering by pillar, name prefix, since/before windows, and
// cursor pagination via `before` (ISO occurred_at).
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SystemEventRow } from "../types";

interface ListInput {
  limit?: number;
  pillar?: string;
  name?: string;     // exact match OR prefix when ending in "."
  since?: string;    // ISO; inclusive lower bound on occurred_at
  before?: string;   // ISO; exclusive upper bound — cursor for pagination
}

export const listRecentSystemEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: ListInput | undefined) => ({
    limit: Math.min(Math.max(input?.limit ?? 50, 1), 200),
    pillar: input?.pillar,
    name: input?.name,
    since: input?.since,
    before: input?.before,
  }))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("system_events")
      .select("*")
      .order("occurred_at", { ascending: false })
      .limit(data.limit);
    if (data.pillar) q = q.eq("pillar", data.pillar);
    if (data.name) {
      if (data.name.endsWith(".")) q = q.like("name", `${data.name}%`);
      else q = q.eq("name", data.name);
    }
    if (data.since) q = q.gte("occurred_at", data.since);
    if (data.before) q = q.lt("occurred_at", data.before);
    const { data: rows, error } = await q;
    if (error) throw error;
    const events = (rows ?? []) as unknown as SystemEventRow[];
    return {
      events,
      nextCursor: events.length === data.limit ? events[events.length - 1].occurred_at : null,
    };
  });
