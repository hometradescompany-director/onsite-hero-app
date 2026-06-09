// Steward — recent system events feed (staff only).
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SystemEventRow } from "../types";

export const listRecentSystemEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { limit?: number; pillar?: string } | undefined) => ({
    limit: Math.min(Math.max(input?.limit ?? 50, 1), 200),
    pillar: input?.pillar,
  }))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("system_events")
      .select("*")
      .order("occurred_at", { ascending: false })
      .limit(data.limit);
    if (data.pillar) q = q.eq("pillar", data.pillar);
    const { data: rows, error } = await q;
    if (error) throw error;
    return { events: (rows ?? []) as unknown as SystemEventRow[] };
  });
