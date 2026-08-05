// Cosmos telemetry aggregation — server-only, pure over its inputs.
//
// Maps raw `system_events` rows onto registry kinds using the event prefixes
// already declared in REGISTRY_MANIFEST. Nothing is invented: an event only
// attaches to a registry when its name matches that registry's own prefix.

import { REGISTRY_MANIFEST } from "@/modules/registry";
import { deriveFreshness } from "@/modules/devices/lib/freshness";
import type { DeviceRow } from "@/modules/devices/types";
import type { CosmosTelemetry } from "@/modules/cosmos/health";

export interface RawEvent {
  name: string;
  occurred_at: string;
}

/** Longest declared prefix wins, so `device.trust.` beats `device.`. */
export function registryKindForEventName(name: string): string | null {
  let best: { kind: string; len: number } | null = null;
  for (const r of REGISTRY_MANIFEST) {
    if (!r.eventPrefix) continue;
    if (!name.startsWith(r.eventPrefix)) continue;
    if (!best || r.eventPrefix.length > best.len) {
      best = { kind: r.kind, len: r.eventPrefix.length };
    }
  }
  return best?.kind ?? null;
}

export function aggregateTelemetry(
  events: RawEvent[],
  devices: Array<Pick<DeviceRow, "kind" | "last_seen_at">>,
  windowHours: number,
  now: Date = new Date(),
): CosmosTelemetry {
  const cutoff = now.getTime() - windowHours * 3_600_000;
  const eventCounts: Record<string, number> = {};
  const lastEventAt: Record<string, string | null> = {};

  for (const e of events) {
    const kind = registryKindForEventName(e.name);
    if (!kind) continue;
    const t = Date.parse(e.occurred_at);
    if (Number.isNaN(t)) continue;
    if (t >= cutoff) eventCounts[kind] = (eventCounts[kind] ?? 0) + 1;
    const prev = lastEventAt[kind] ? Date.parse(lastEventAt[kind]!) : -Infinity;
    if (t > prev) lastEventAt[kind] = e.occurred_at;
  }

  const tally = { total: 0, live: 0, idle: 0, stale: 0, silent: 0, neverSeen: 0 };
  for (const d of devices) {
    const { liveness } = deriveFreshness(d as DeviceRow, now);
    tally.total += 1;
    if (liveness === "never_seen") tally.neverSeen += 1;
    else tally[liveness] += 1;
  }

  return {
    capturedAt: now.toISOString(),
    windowHours,
    eventCounts,
    lastEventAt,
    devices: tally,
  };
}
