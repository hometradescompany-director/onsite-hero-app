import { projectOrbitMatter } from '../modules/cosmos/event-matter';
// Orbit traffic — server-only aggregation over the event spine.
// Pure over its inputs so it can be reasoned about and tested.

export interface OrbitEventRow {
  id: string;
  name: string;
  pillar: string;
  occurred_at: string;
  cell_kind: string | null;
  cell_id: string | null;
  actor_user_id: string | null;
}

export interface OrbitTimeline {
  matter: ReturnType<typeof projectOrbitMatter>;
  capturedAt: string;
  sinceHours: number;
  /** Events matching the orbit, newest first. */
  events: OrbitEventRow[];
  /** Distinct event names observed, with counts, busiest first. */
  eventTypes: Array<{ name: string; count: number }>;
  /** Distinct domains observed, with counts. */
  domains: Array<{ pillar: string; count: number }>;
  /** Per-day buckets (oldest first) for the sparkline. */
  buckets: Array<{ day: string; count: number }>;
  truncated: boolean;
}

export function matchesOrbit(
  row: { name: string; pillar: string },
  prefixes: string[],
  domainIds: string[],
): boolean {
  const prefixOk =
    prefixes.length === 0 || prefixes.some((p) => row.name.startsWith(p));
  const domainOk = domainIds.length === 0 || domainIds.includes(row.pillar);
  // An orbit's traffic is its prefixes; the domain filter narrows further.
  return prefixOk && domainOk;
}

export function buildOrbitTimeline(
  rows: OrbitEventRow[],
  prefixes: string[],
  domainIds: string[],
  sinceHours: number,
  limit: number,
  now: Date = new Date(),
): OrbitTimeline {
  const cutoff = now.getTime() - sinceHours * 3_600_000;

  const matched = rows
    .filter((r) => {
      const t = Date.parse(r.occurred_at);
      return !Number.isNaN(t) && t >= cutoff && matchesOrbit(r, prefixes, domainIds);
    })
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));

  const byName = new Map<string, number>();
  const byDomain = new Map<string, number>();
  const byDay = new Map<string, number>();

  for (const r of matched) {
    byName.set(r.name, (byName.get(r.name) ?? 0) + 1);
    byDomain.set(r.pillar, (byDomain.get(r.pillar) ?? 0) + 1);
    const day = r.occurred_at.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }

  return {
    matter: projectOrbitMatter(matched.slice(0, limit)),
    capturedAt: now.toISOString(),
    sinceHours,
    events: matched.slice(0, limit),
    eventTypes: [...byName.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    domains: [...byDomain.entries()]
      .map(([pillar, count]) => ({ pillar, count }))
      .sort((a, b) => b.count - a.count),
    buckets: [...byDay.entries()]
      .map(([day, count]) => ({ day, count }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    truncated: matched.length > limit,
  };
}

