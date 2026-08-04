// Devices — decay transition audit log.
//
// Reads the durable record of `device.stale` / `device.silent` from the event
// spine (system_events) and pairs each transition with the subscriptions that
// were listening for it. Storage stays in Steward; this only reads.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SystemEventRow } from "@/modules/steward/types";
import {
  DECAY_EVENT_NAMES,
  buildDecayAudit,
  type SubscriptionRecord,
} from "./decay-audit";
import { attributeImpacts, summariseImpacts, type DecayImpact } from "./decay-impact";

interface AuditInput {
  limit?: number;
  rung?: "stale" | "silent" | "all";
  deviceCellId?: string;
  since?: string;
  before?: string;
}

export const listDeviceDecayAudit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: AuditInput | undefined) => ({
    limit: Math.min(Math.max(input?.limit ?? 50, 1), 200),
    rung: input?.rung ?? "all",
    deviceCellId: input?.deviceCellId ?? null,
    since: input?.since ?? null,
    before: input?.before ?? null,
  }))
  .handler(async ({ data, context }) => {
    const names =
      data.rung === "all"
        ? [...DECAY_EVENT_NAMES]
        : [`device.${data.rung}`];

    let q = context.supabase
      .from("system_events")
      .select("*")
      .in("name", names)
      .order("occurred_at", { ascending: false })
      .limit(data.limit);
    if (data.deviceCellId) q = q.eq("cell_id", data.deviceCellId);
    if (data.since) q = q.gte("occurred_at", data.since);
    if (data.before) q = q.lt("occurred_at", data.before);

    const { data: eventRows, error } = await q;
    if (error) throw new Error(error.message);
    const events = (eventRows ?? []) as unknown as SystemEventRow[];

    const { data: subRows } = await context.supabase
      .from("registry_subscriptions")
      .select("registry_kind, event_pattern, handler, is_active");
    const subscriptions = (subRows ?? []) as unknown as SubscriptionRecord[];

    const cellIds = Array.from(
      new Set(events.map((e) => e.cell_id).filter((v): v is string => Boolean(v))),
    );
    const deviceNames: Record<string, { name: string | null; kind: string | null }> = {};
    if (cellIds.length) {
      const { data: devices } = await (context.supabase as any)
        .from("devices")
        .select("id, name, kind")
        .in("id", cellIds);
      for (const d of (devices ?? []) as Array<{ id: string; name: string | null; kind: string | null }>) {
        deviceNames[d.id] = { name: d.name, kind: d.kind };
      }
    }

    const entries = buildDecayAudit(events, subscriptions, deviceNames);

    // Impact attribution: every non-liveness action recorded against these
    // devices from the oldest transition onward, bucketed into its window.
    let impacts: Record<string, DecayImpact[]> = {};
    if (entries.length && cellIds.length) {
      const oldest = entries[entries.length - 1].occurredAt;
      const { data: impactRows } = await context.supabase
        .from("system_events")
        .select("*")
        .in("cell_id", cellIds)
        .gte("occurred_at", oldest)
        .order("occurred_at", { ascending: true })
        .limit(1000);
      impacts = attributeImpacts(
        entries,
        (impactRows ?? []) as unknown as SystemEventRow[],
      );
    }

    return {
      entries: entries.map((e) => ({
        ...e,
        impacts: impacts[e.eventId] ?? [],
        impactCounts: summariseImpacts(impacts[e.eventId] ?? []),
      })),
      counts: {
        total: entries.length,
        stale: entries.filter((e) => e.rung === "stale").length,
        silent: entries.filter((e) => e.rung === "silent").length,
        blocked: Object.values(impacts)
          .flat()
          .filter((i) => i.kind === "blocked").length,
      },
      nextCursor: events.length === data.limit ? events[events.length - 1].occurred_at : null,
    };
  });

