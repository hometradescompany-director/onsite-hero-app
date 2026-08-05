// Heartbeat freshness derivation.
//
// KERNEL.md §7: "Trust is derived from capability validity + heartbeat
// freshness + human approval." Nothing consumed the heartbeat until now —
// `device.seen` events were emitted and never read. This module is the
// consumer: a pure, transport-agnostic derivation from a DeviceRow to a
// liveness standing and a trust standing. No storage, no clock ownership —
// `now` is always passed in so the derivation is testable and replayable.

import type { DeviceKind, DeviceRow, DeviceStatus } from "../types";
import {
  DEFAULT_POLICIES,
  policyFor,
  type LivenessPolicyMap,
} from "./thresholds";
import {
  deriveHeartbeat,
  type HeartbeatReading,
  type Liveness,
} from "@/modules/auditability/lib/heartbeat";

// The ladder itself lives at the universal level (C17 / KERNEL §10): one
// derivation shared by every body in Atlas. Devices supply the policy; the
// ladder maths is not duplicated here.
export type { Liveness };

/** How much the Hub may rely on the device, derived from all three inputs. */
export type TrustStanding = "trusted" | "provisional" | "degraded" | "untrusted";

export type FreshnessReading = HeartbeatReading;

export function expectedIntervalSeconds(
  kind: DeviceKind | null,
  policies: Partial<LivenessPolicyMap> = DEFAULT_POLICIES,
): number {
  return policyFor(kind, policies).expectedIntervalSeconds;
}

/** Pure: derive heartbeat freshness for one device at a given instant. */
export function deriveFreshness(
  device: Pick<DeviceRow, "kind" | "last_seen_at">,
  now: Date = new Date(),
  policies: Partial<LivenessPolicyMap> = DEFAULT_POLICIES,
): FreshnessReading {
  return deriveHeartbeat({
    lastObservedAt: device.last_seen_at,
    policy: policyFor(device.kind, policies),
    now,
  });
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
  policies: Partial<LivenessPolicyMap> = DEFAULT_POLICIES,
): TrustReading {
  const freshness = deriveFreshness(device, now, policies);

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
export function summariseFleet(
  devices: DeviceRow[],
  now: Date = new Date(),
  policies: Partial<LivenessPolicyMap> = DEFAULT_POLICIES,
): FleetSummary {
  const byLiveness: Record<Liveness, number> = { live: 0, idle: 0, stale: 0, silent: 0, never_seen: 0 };
  const byStanding: Record<TrustStanding, number> = { trusted: 0, provisional: 0, degraded: 0, untrusted: 0 };
  let needingAttention = 0;

  for (const d of devices) {
    const t = deriveTrust(d, now, policies);

    byLiveness[t.liveness] += 1;
    byStanding[t.standing] += 1;
    if (d.status !== "revoked" && (t.standing === "degraded" || t.standing === "provisional" || t.liveness === "silent")) {
      needingAttention += 1;
    }
  }

  return { total: devices.length, byLiveness, byStanding, needingAttention };
}

/** Human-readable relative age, e.g. "4m ago". Shared with every level. */
export { formatAge } from "@/modules/auditability/lib/heartbeat";
