import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  buildOrbitTimeline,
  type OrbitEventRow,
} from "./cosmos-orbit-events.server";

export interface OrbitTimelineInput {
  /** Event name prefixes that define the orbit's traffic. */
  prefixes: string[];
  /** Optional domain (pillar) narrowing. */
  domainIds?: string[];
  sinceHours?: number;
  limit?: number;
}

/**
 * Events that have travelled a given orbit. Read-only; emits nothing.
 */
export const getOrbitTimeline = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: OrbitTimelineInput) => ({
    prefixes: Array.isArray(input.prefixes) ? input.prefixes.slice(0, 40) : [],
    domainIds: Array.isArray(input.domainIds) ? input.domainIds.slice(0, 20) : [],
    sinceHours: Math.min(Math.max(Number(input.sinceHours) || 168, 1), 24 * 365),
    limit: Math.min(Math.max(Number(input.limit) || 200, 1), 500),
  }))
  .handler(async ({ data, context }) => {
    const now = new Date();
    const sinceIso = new Date(
      now.getTime() - data.sinceHours * 3_600_000,
    ).toISOString();

    let query = (context.supabase as any)
      .from("system_events")
      .select("id, name, pillar, occurred_at, cell_kind, cell_id, actor_user_id")
      .gte("occurred_at", sinceIso)
      .order("occurred_at", { ascending: false })
      .limit(4000);

    if (data.prefixes.length > 0) {
      query = query.or(
        data.prefixes.map((p) => `name.like.${p.replace(/[,)]/g, "")}%`).join(","),
      );
    }

    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);

    return buildOrbitTimeline(
      (rows ?? []) as OrbitEventRow[],
      data.prefixes,
      data.domainIds,
      data.sinceHours,
      data.limit,
      now,
    );
  });
