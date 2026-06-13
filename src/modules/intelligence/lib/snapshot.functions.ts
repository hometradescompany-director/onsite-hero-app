// Intelligence — snapshot server function.
//
// Pulls from `system_events` (Steward) and joins with cheap counts from
// operational tables to produce a single dashboard payload. All access is
// staff-only via requireSupabaseAuth + the existing RLS policies.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Pillar, SystemEventRow } from "@/modules/steward";
import type { IntelligenceSnapshot, PillarKpi, TimeseriesPoint } from "../types";

const PILLAR_LABELS: Record<Pillar, string> = {
  operations: "Operations",
  intelligence: "Intelligence",
  communications: "Communications",
  strategy: "Strategy",
  steward: "Steward",
};

const ALL_PILLARS: Pillar[] = [
  "operations",
  "intelligence",
  "communications",
  "strategy",
  "steward",
];

function dayKey(iso: string) {
  return iso.slice(0, 10); // yyyy-mm-dd UTC
}

export const getIntelligenceSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<IntelligenceSnapshot> => {
    const now = new Date();
    const iso7 = new Date(now.getTime() - 7 * 86400_000).toISOString();
    const iso14 = new Date(now.getTime() - 14 * 86400_000).toISOString();
    const iso30 = new Date(now.getTime() - 30 * 86400_000).toISOString();

    const { supabase } = context;

    const [
      allTime,
      last14,            // full 14d window — drives spark + last7 + prev7
      last30,
      recent,
    ] = await Promise.all([
      supabase.from("system_events").select("id", { count: "exact", head: true }),
      supabase.from("system_events").select("pillar,name,occurred_at").gte("occurred_at", iso14),
      supabase.from("system_events").select("id", { count: "exact", head: true }).gte("occurred_at", iso30),
      supabase
        .from("system_events")
        .select("*")
        .order("occurred_at", { ascending: false })
        .limit(25),
    ]);

    const rows14 = (last14.data ?? []) as { pillar: string; name: string; occurred_at: string }[];

    const last7Rows = rows14.filter((r) => r.occurred_at >= iso7);
    const prev7Rows = rows14.filter((r) => r.occurred_at < iso7);

    const countByPillarLast7 = new Map<string, number>();
    const lastByPillar = new Map<string, string>();
    const nameCounts = new Map<string, number>();
    for (const r of last7Rows) {
      countByPillarLast7.set(r.pillar, (countByPillarLast7.get(r.pillar) ?? 0) + 1);
      nameCounts.set(r.name, (nameCounts.get(r.name) ?? 0) + 1);
      const prevLast = lastByPillar.get(r.pillar);
      if (!prevLast || r.occurred_at > prevLast) lastByPillar.set(r.pillar, r.occurred_at);
    }
    const countByPillarPrev7 = new Map<string, number>();
    for (const r of prev7Rows) {
      countByPillarPrev7.set(r.pillar, (countByPillarPrev7.get(r.pillar) ?? 0) + 1);
    }

    // Build daily buckets for last 14 days (oldest → newest), per pillar + total.
    const days: string[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400_000);
      days.push(d.toISOString().slice(0, 10));
    }
    const totalByDay = new Map<string, number>();
    const pillarByDay = new Map<string, Map<string, number>>();
    days.forEach((d) => totalByDay.set(d, 0));
    for (const r of rows14) {
      const d = dayKey(r.occurred_at);
      totalByDay.set(d, (totalByDay.get(d) ?? 0) + 1);
      let m = pillarByDay.get(r.pillar);
      if (!m) { m = new Map(); pillarByDay.set(r.pillar, m); }
      m.set(d, (m.get(d) ?? 0) + 1);
    }
    const timeseries14d: TimeseriesPoint[] = days.map((d) => ({ day: d, count: totalByDay.get(d) ?? 0 }));

    const pillars: PillarKpi[] = ALL_PILLARS.map((p) => {
      const v = countByPillarLast7.get(p) ?? 0;
      const prev = countByPillarPrev7.get(p) ?? 0;
      const m = pillarByDay.get(p);
      const spark = days.map((d) => m?.get(d) ?? 0);
      return {
        pillar: p,
        label: PILLAR_LABELS[p],
        value: v,
        unit: "events / 7d",
        delta7d: v - prev,
        lastEventAt: lastByPillar.get(p),
        spark,
      };
    });

    const topEventNames = Array.from(nameCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      generatedAt: now.toISOString(),
      totals: {
        eventsLast7d: last7Rows.length,
        eventsLast30d: last30.count ?? 0,
        eventsAllTime: allTime.count ?? 0,
      },
      pillars,
      topEventNames,
      timeseries14d,
      recentEvents: (recent.data ?? []) as unknown as SystemEventRow[],
    };
  });
