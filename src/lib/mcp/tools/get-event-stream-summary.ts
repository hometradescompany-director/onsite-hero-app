import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

type Bucket = { count: number; firstAt: string; lastAt: string };

function track(map: Record<string, Bucket>, key: string, at: string) {
  const existing = map[key];
  if (!existing) {
    map[key] = { count: 1, firstAt: at, lastAt: at };
    return;
  }
  existing.count += 1;
  if (at < existing.firstAt) existing.firstAt = at;
  if (at > existing.lastAt) existing.lastAt = at;
}

function toSorted(map: Record<string, Bucket>, keyName: string) {
  return Object.entries(map)
    .map(([key, b]) => ({ [keyName]: key, ...b }))
    .sort((a, b) => b.count - a.count);
}

export default defineTool({
  name: "get_event_stream_summary",
  title: "Summarise the event stream",
  description:
    "Aggregate the Steward event spine over a time window: throughput per event name, per pillar and per entity kind, " +
    "plus the busiest hours and any dedup-key collisions. Use this to see what the Hub has actually been doing.",
  inputSchema: {
    window_hours: z.number().int().min(1).max(720).optional().describe("Observation window in hours (default 24)."),
    name_prefix: z.string().trim().optional().describe("Restrict to events whose name starts with this prefix."),
    pillar: z.string().trim().optional().describe("Restrict to one spine pillar."),
    event_limit: z.number().int().min(100).max(5000).optional().describe("Maximum events to scan (default 2000)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ window_hours, name_prefix, pillar, event_limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const windowHours = window_hours ?? 24;
    const now = new Date();
    const since = new Date(now.getTime() - windowHours * 3_600_000).toISOString();

    let query = supabaseForUser(ctx)
      .from("system_events")
      .select("name, pillar, cell_kind, occurred_at, dedup_key")
      .gte("occurred_at", since)
      .order("occurred_at", { ascending: false })
      .limit(event_limit ?? 2000);
    if (name_prefix) query = query.like("name", `${name_prefix}%`);
    if (pillar) query = query.eq("pillar", pillar);

    const { data, error } = await query;
    if (error) return fail(error.message);

    const rows = data ?? [];
    const byName: Record<string, Bucket> = {};
    const byPillar: Record<string, Bucket> = {};
    const byCellKind: Record<string, Bucket> = {};
    const byHour: Record<string, number> = {};
    const dedupSeen: Record<string, number> = {};

    for (const e of rows) {
      const at = e.occurred_at as string;
      track(byName, e.name, at);
      track(byPillar, e.pillar ?? "unassigned", at);
      track(byCellKind, e.cell_kind ?? "unassigned", at);
      byHour[at.slice(0, 13) + ":00Z"] = (byHour[at.slice(0, 13) + ":00Z"] ?? 0) + 1;
      if (e.dedup_key) dedupSeen[e.dedup_key] = (dedupSeen[e.dedup_key] ?? 0) + 1;
    }

    const timestamps = rows.map((e) => e.occurred_at as string).sort();

    return ok({
      capturedAt: now.toISOString(),
      windowHours,
      since,
      eventsScanned: rows.length,
      truncated: rows.length >= (event_limit ?? 2000),
      firstEventAt: timestamps[0] ?? null,
      lastEventAt: timestamps[timestamps.length - 1] ?? null,
      byName: toSorted(byName, "name"),
      byPillar: toSorted(byPillar, "pillar"),
      byCellKind: toSorted(byCellKind, "cellKind"),
      busiestHours: Object.entries(byHour)
        .map(([hour, count]) => ({ hour, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 12),
      duplicateDedupKeys: Object.entries(dedupSeen)
        .filter(([, n]) => n > 1)
        .map(([dedupKey, count]) => ({ dedupKey, count })),
    });
  },
});
