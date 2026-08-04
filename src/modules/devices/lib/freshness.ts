// Heartbeat freshness derivation.
//
// KERNEL.md §7: "Trust is derived from capability validity + heartbeat
// freshness + human approval." Nothing consumed the heartbeat until now —
// `device.seen` events were emitted and never read. This module is the
// consumer: a pure, transport-agnostic derivation from a DeviceRow to a
// liveness standing and a trust standing. No storage, no clock ownership —
// `now` is always passed in so the derivation is testable and replayable.

import type { DeviceKind, DeviceRow, DeviceStatus } from "../types";

/** How alive the device is, derived only from heartbeat recency. */
export type Liveness = "live" | "idle" | "stale" | "silent" | "never_seen";

/** How much the Hub may rely on the device, derived from all three inputs. */
export type TrustStanding = "trusted" | "provisional" | "degraded" | "untrusted";

/** Seconds a device of this kind may go quiet before it is no longer `live`. */
const EXPECTED_INTERVAL_S: Record<DeviceKind | "unknown", number> = {
  sensor: 300,        // 5 min — chatty by nature
  wearable: 900,      // 15 min
  ar_glasses: 900,
  mobile: 3_600,      // 1 h — sleeps aggressively
  tablet: 3_600,
  desktop: 14_400,    // 4 h
  other: 3_600,
  unknown: 3_600,
};

/** Multiples of the expected interval that define each rung of the ladder. */
const IDLE_FACTOR = 3;
const STALE_FACTOR = 12;

export interface FreshnessReading {
  liveness: Liveness;
  /** Seconds since the last heartbeat, or null if never seen. */
  ageSeconds: number | null;
  /** Expected heartbeat interval for this device kind, in seconds. */
  expectedIntervalSeconds: number;
  /** Age as a multiple of the expected interval. */
  overdueFactor: number | null;
}

export function expectedIntervalSeconds(kind: DeviceKind | null): number {
  return EXPECTED_INTERVAL_S[kind ?? "unknown"] ?? EXPECTED_INTERVAL_S.unknown;
}

/** Pure: derive heartbeat freshness for one device at a given instant. */
export function deriveFreshness(
  device: Pick<DeviceRow, "kind" | "last_seen_at">,
  now: Date = new Date(),
): FreshnessReading {
  const expected = expectedIntervalSeconds(device.kind);

  if (!device.last_seen_at) {
    return { liveness: "never_seen", ageSeconds: null, expectedIntervalSeconds: expected, overdueFactor: null };
  }

  const seen = Date.parse(device.last_seen_at);
  if (Number.isNaN(seen)) {
    return { liveness: "never_seen", ageSeconds: null, expectedIntervalSeconds: expected, overdueFactor: null };
  }

  // Clock skew: a future heartbeat is treated as "just now", never negative.
  const ageSeconds = Math.max(0, Math.round((now.getTime() - seen) / 1000));
  const overdueFactor = ageSeconds / expected;

  const liveness: Liveness =
    overdueFactor <= 1 ? "live"
    : overdueFactor <= IDLE_FACTOR ? "idle"
    : overdueFactor <= STALE_FACTOR ? "stale"
    : "silent";

  return { liveness, ageSeconds, expectedIntervalSeconds: expected, overdueFactor };
}

export interface TrustReading extends FreshnessReading {
  standing: TrustStanding;
  /** Plain-language reason, safe to show a human. */
  reason: string;
  /** Whether the Hub should accept new writes attributed to this device. */
  acceptsWrites: boolean;
}

/**
 * Pure: derive trust standing from human approval (`status`), capability set,
 * and heartbeat freshness. Fails closed — an unknown status is untrusted.
 */
export function deriveTrust(
  device: Pick<DeviceRow, "kind" | "last_seen_at" | "status" | "capabilities">,
  now: Date = new Date(),
): TrustReading {
  const freshness = deriveFreshness(device, now);
  const hasCapabilities = Array.isArray(device.capabilities) && device.capabilities.length > 0;

  const deny = (standing: TrustStanding, reason: string): TrustReading => ({
    ...freshness, standing, reason, acceptsWrites: false,
  });

  const status: DeviceStatus | string = device.status;
  if (status === "revoked") return deny("untrusted", "Revoked by a human steward.");
  if (status === "lost") return deny("untrusted", "Reported lost.");
  if (status === "registered") {
    return deny("provisional", "Registered but not yet approved by a human steward.");
  }
  if (status !== "trusted") return deny("untrusted", `Unknown device status "${String(status)}" — failing closed.`);

  // Human approval is present from here on.
  if (!hasCapabilities) return deny("degraded", "Approved, but holds no capabilities — nothing it may do.");

  switch (freshness.liveness) {
    case "never_seen":
      return deny("degraded", "Approved but has never sent a heartbeat.");
    case "silent":
      return deny("untrusted", "Silent far beyond its expected heartbeat interval.");
    case "stale":
      return deny("degraded", "Heartbeat is stale — presence can no longer be assumed.");
    case "idle":
      return { ...freshness, standing: "trusted", reason: "Approved, capable, heartbeat slightly overdue.", acceptsWrites: true };
    default:
      return { ...freshness, standing: "trusted", reason: "Approved, capable, heartbeat current.", acceptsWrites: true };
  }
}

export interface FleetSummary {
  total: number;
  byLiveness: Record<Liveness, number>;
  byStanding: Record<TrustStanding, number>;
  /** Devices that need a human to look at them. */
  needingAttention: number;
}

/** Pure: fleet-level roll-up for the Devices console. */
export function summariseFleet(devices: DeviceRow[], now: Date = new Date()): FleetSummary {
  const byLiveness: Record<Liveness, number> = { live: 0, idle: 0, stale: 0, silent: 0, never_seen: 0 };
  const byStanding: Record<TrustStanding, number> = { trusted: 0, provisional: 0, degraded: 0, untrusted: 0 };
  let needingAttention = 0;

  for (const d of devices) {
    const t = deriveTrust(d, now);
    byLiveness[t.liveness] += 1;
    byStanding[t.standing] += 1;
    if (d.status !== "revoked" && (t.standing === "degraded" || t.standing === "provisional" || t.liveness === "silent")) {
      needingAttention += 1;
    }
  }

  return { total: devices.length, byLiveness, byStanding, needingAttention };
}

/** Human-readable relative age, e.g. "4m ago". */
export function formatAge(ageSeconds: number | null): string {
  if (ageSeconds === null) return "never";
  if (ageSeconds < 60) return `${ageSeconds}s ago`;
  if (ageSeconds < 3_600) return `${Math.floor(ageSeconds / 60)}m ago`;
  if (ageSeconds < 86_400) return `${Math.floor(ageSeconds / 3_600)}h ago`;
  return `${Math.floor(ageSeconds / 86_400)}d ago`;
}
