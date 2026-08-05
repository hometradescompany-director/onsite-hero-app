// Device liveness transitions — pure planner.
//
// `deriveFreshness` tells us *what a device is now*. Nothing told the rest of
// the Hub *that it changed*. This module turns a derived reading into the
// event a subscriber can safely react to, without owning storage or a clock.
//
// Idempotency without new schema: each planned event carries a dedup key of
// `device.liveness:<deviceId>:<liveness>:<last_seen_at>`. The unique partial
// index on `system_events.dedup_key` means a repeated sweep over the same
// quiet device emits nothing. A fresh heartbeat changes `last_seen_at`, so the
// next decay through the same rung emits again — exactly once per decay cycle.

import type { DeviceRow } from "../types";
import { deriveFreshness, type Liveness } from "./freshness";
import type { AdminEmitEvent } from "@/modules/steward/lib/admin-emit";
import {
  DEGRADED_LIVENESS as UNIVERSAL_DEGRADED,
  PRECEDING_RUNG as UNIVERSAL_PRECEDING,
} from "@/modules/auditability/lib/heartbeat";

/** Rungs a subscriber cares about — quiet enough to stop relying on. */
export const DEGRADED_LIVENESS: ReadonlyArray<Liveness> = UNIVERSAL_DEGRADED;

/** The rung immediately below each degraded rung, used as `from`. */
const PRECEDING_RUNG: Record<string, Liveness> = UNIVERSAL_PRECEDING;

export interface LivenessTransition {
  deviceId: string;
  deviceKey: string;
  from: Liveness;
  to: Liveness;
  ageSeconds: number | null;
  overdueFactor: number | null;
  expectedIntervalSeconds: number;
  lastSeenAt: string | null;
  dedupKey: string;
}

export function dedupKeyFor(device: Pick<DeviceRow, "id" | "last_seen_at">, liveness: Liveness): string {
  return `device.liveness:${device.id}:${liveness}:${device.last_seen_at ?? "_"}`;
}

/**
 * Pure: plan the transitions worth announcing for a fleet at a given instant.
 * Revoked devices are skipped — a human already withdrew reliance on them, so
 * their silence is expected rather than newsworthy.
 */
export function planLivenessTransitions(
  devices: DeviceRow[],
  now: Date = new Date(),
): LivenessTransition[] {
  const out: LivenessTransition[] = [];

  for (const device of devices) {
    if (device.status === "revoked") continue;
    const reading = deriveFreshness(device, now);
    if (!DEGRADED_LIVENESS.includes(reading.liveness)) continue;

    out.push({
      deviceId: device.id,
      deviceKey: device.device_id,
      from: PRECEDING_RUNG[reading.liveness] ?? "idle",
      to: reading.liveness,
      ageSeconds: reading.ageSeconds,
      overdueFactor: reading.overdueFactor,
      expectedIntervalSeconds: reading.expectedIntervalSeconds,
      lastSeenAt: device.last_seen_at,
      dedupKey: dedupKeyFor(device, reading.liveness),
    });
  }

  return out;
}

/** Pure: map a planned transition onto the event spine's emission shape. */
export function transitionToEvent(t: LivenessTransition): AdminEmitEvent {
  return {
    name: t.to === "silent" ? "device.silent" : "device.stale",
    pillar: "operations",
    cellKind: "device",
    cellId: t.deviceId,
    dedupKey: t.dedupKey,
    payload: {
      device_id: t.deviceKey,
      from: t.from,
      to: t.to,
      age_seconds: t.ageSeconds,
      overdue_factor: t.overdueFactor === null ? null : Math.round(t.overdueFactor * 100) / 100,
      expected_interval_seconds: t.expectedIntervalSeconds,
      last_seen_at: t.lastSeenAt,
    },
  };
}

export function planLivenessEvents(devices: DeviceRow[], now: Date = new Date()): AdminEmitEvent[] {
  return planLivenessTransitions(devices, now).map(transitionToEvent);
}
