import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { deriveFreshness } from "../../../modules/devices/lib/freshness";
import type { DeviceRow } from "../../../modules/devices/types";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

/** Longest declared prefix wins, so `device.trust.` beats `device.`. */
function kindForEvent(name: string, prefixes: Array<{ kind: string; prefix: string }>): string | null {
  let best: { kind: string; len: number } | null = null;
  for (const p of prefixes) {
    if (!name.startsWith(p.prefix)) continue;
    if (!best || p.prefix.length > best.len) best = { kind: p.kind, len: p.prefix.length };
  }
  return best?.kind ?? null;
}

export default defineTool({
  name: "get_cosmos_telemetry",
  title: "Get Cosmos telemetry",
  description:
    "Snapshot the Cosmos health overlays: event throughput and last-event decay per registry kind, plus device heartbeat liveness standing.",
  inputSchema: {
    window_hours: z.number().int().min(1).max(720).optional().describe("Observation window in hours (default 24)."),
    event_limit: z.number().int().min(100).max(5000).optional().describe("Maximum recent events to scan (default 2000)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ window_hours, event_limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const windowHours = window_hours ?? 24;
    const now = new Date();

    const [registries, events, devices] = await Promise.all([
      supabase.from("registry_definitions").select("kind, pillar, status, event_prefix"),
      supabase
        .from("system_events")
        .select("name, occurred_at")
        .order("occurred_at", { ascending: false })
        .limit(event_limit ?? 2000),
      supabase.from("devices").select("id, kind, status, last_seen_at"),
    ]);

    const firstError = registries.error ?? events.error ?? devices.error;
    if (firstError) return fail(firstError.message);

    const prefixes = (registries.data ?? [])
      .filter((r): r is typeof r & { event_prefix: string } => Boolean(r.event_prefix))
      .map((r) => ({ kind: r.kind, prefix: r.event_prefix }));

    const cutoff = now.getTime() - windowHours * 3_600_000;
    const eventCounts: Record<string, number> = {};
    const lastEventAt: Record<string, string> = {};
    for (const e of events.data ?? []) {
      const kind = kindForEvent(e.name, prefixes);
      if (!kind) continue;
      const t = Date.parse(e.occurred_at);
      if (Number.isNaN(t)) continue;
      if (t >= cutoff) eventCounts[kind] = (eventCounts[kind] ?? 0) + 1;
      const prev = lastEventAt[kind] ? Date.parse(lastEventAt[kind]) : -Infinity;
      if (t > prev) lastEventAt[kind] = e.occurred_at;
    }

    const tally = { total: 0, live: 0, idle: 0, stale: 0, silent: 0, neverSeen: 0 };
    for (const d of devices.data ?? []) {
      const { liveness } = deriveFreshness(d as DeviceRow, now);
      tally.total += 1;
      if (liveness === "never_seen") tally.neverSeen += 1;
      else tally[liveness] += 1;
    }

    return ok({
      capturedAt: now.toISOString(),
      windowHours,
      eventsScanned: events.data?.length ?? 0,
      registries: (registries.data ?? []).map((r) => ({
        kind: r.kind,
        pillar: r.pillar,
        status: r.status,
        eventsInWindow: eventCounts[r.kind] ?? 0,
        lastEventAt: lastEventAt[r.kind] ?? null,
      })),
      devices: tally,
    });
  },
});
