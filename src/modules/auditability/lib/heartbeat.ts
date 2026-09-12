// Universal heartbeat — the liveness ladder at every level of Atlas.
//
// KERNEL.md §10: "Every registry publishes health metrics: event rate, last
// event…". C17 (Recursive Auditability) says the same shape repeats at every
// scale. The ladder was implemented once, for devices only. This module is
// that same ladder, lifted out of the device registry so there is one
// derivation rather than two.
//
// Historical note: "Heartbeat V4" was a structural mnemonic for the
// four-chamber recognition pattern, not semantic versioning. It must not be
// normalised to v4.0, auto-incremented, or treated as a release boundary. See
// mem://doctrine/heartbeat-v4.
//
// Pure. No storage, no I/O, no clock ownership — `now` is always passed in so
// the derivation is testable and replayable.

/** How alive a body is, derived only from the recency of its last pulse. */
export type Liveness = "live" | "idle" | "stale" | "silent" | "never_seen";

export const LIVENESS_ORDER: ReadonlyArray<Liveness> = [
  "live",
  "idle",
  "stale",
  "silent",
  "never_seen",
];

export const LIVENESS_LABEL: Record<Liveness, string> = {
  live: "Live",
  idle: "Idle",
  stale: "Stale",
  silent: "Silent",
  never_seen: "Never seen",
};

/** Multiples of the expected interval that define each rung of the ladder. */
export const DEFAULT_IDLE_FACTOR = 3;
export const DEFAULT_STALE_FACTOR = 12;

export interface HeartbeatPolicy {
  /** Seconds a body may go quiet before it is no longer `live`. */
  expectedIntervalSeconds: number;
  /** Overdue factor above which the body is `stale`. */
  idleFactor: number;
  /** Overdue factor above which the body is `silent`. */
  staleFactor: number;
}

export interface HeartbeatReading {
  liveness: Liveness;
  /** Seconds since the last observed pulse, or null if never observed. */
  ageSeconds: number | null;
  expectedIntervalSeconds: number;
  /** Age as a multiple of the expected interval. */
  overdueFactor: number | null;
}

export interface HeartbeatInput {
  /** ISO timestamp of the most recent observation, or null. */
  lastObservedAt: string | null | undefined;
  policy: HeartbeatPolicy;
  now?: Date;
}

/**
 * Pure: derive the liveness rung for any body at a given instant.
 *
 * A body with no observed pulse returns `never_seen` — never a fabricated
 * "healthy". Representation must declare its own boundaries (C16).
 */
export function deriveHeartbeat({
  lastObservedAt,
  policy,
  now = new Date(),
}: HeartbeatInput): HeartbeatReading {
  const expected = policy.expectedIntervalSeconds;

  if (!lastObservedAt) {
    return {
      liveness: "never_seen",
      ageSeconds: null,
      expectedIntervalSeconds: expected,
      overdueFactor: null,
    };
  }

  const seen = Date.parse(lastObservedAt);
  if (Number.isNaN(seen)) {
    return {
      liveness: "never_seen",
      ageSeconds: null,
      expectedIntervalSeconds: expected,
      overdueFactor: null,
    };
  }

  // Clock skew: a pulse from the future is treated as "just now", never negative.
  const ageSeconds = Math.max(0, Math.round((now.getTime() - seen) / 1000));
  const overdueFactor = ageSeconds / expected;

  const liveness: Liveness =
    overdueFactor <= 1
      ? "live"
      : overdueFactor <= policy.idleFactor
        ? "idle"
        : overdueFactor <= policy.staleFactor
          ? "stale"
          : "silent";

  return { liveness, ageSeconds, expectedIntervalSeconds: expected, overdueFactor };
}

/** Rungs a subscriber cares about — quiet enough to stop relying on. */
export const DEGRADED_LIVENESS: ReadonlyArray<Liveness> = ["stale", "silent"];

/** The rung immediately below each degraded rung, used as `from`. */
export const PRECEDING_RUNG: Record<string, Liveness> = {
  stale: "idle",
  silent: "stale",
};

/** Human-readable relative age, e.g. "4m ago". */
export function formatAge(ageSeconds: number | null): string {
  if (ageSeconds === null) return "never";
  if (ageSeconds < 60) return `${ageSeconds}s ago`;
  if (ageSeconds < 3_600) return `${Math.floor(ageSeconds / 60)}m ago`;
  if (ageSeconds < 86_400) return `${Math.floor(ageSeconds / 3_600)}h ago`;
  return `${Math.floor(ageSeconds / 86_400)}d ago`;
}

// ---------------------------------------------------------------------------
// Level policy — how fast each scale of Atlas is expected to pulse.
//
// An event registry is chatty; a steward identity is not. A level with no
// declared interval reports liveness as unobserved rather than guessing, so
// the caller must opt a level in deliberately.
// ---------------------------------------------------------------------------

import type { AuditableLevel } from "../types";

export const LEVEL_HEARTBEAT_POLICY: Partial<Record<AuditableLevel, HeartbeatPolicy>> = {
  event: { expectedIntervalSeconds: 300, idleFactor: DEFAULT_IDLE_FACTOR, staleFactor: DEFAULT_STALE_FACTOR },
  entity: { expectedIntervalSeconds: 86_400, idleFactor: DEFAULT_IDLE_FACTOR, staleFactor: DEFAULT_STALE_FACTOR },
  registry: { expectedIntervalSeconds: 86_400, idleFactor: DEFAULT_IDLE_FACTOR, staleFactor: DEFAULT_STALE_FACTOR },
  module: { expectedIntervalSeconds: 172_800, idleFactor: DEFAULT_IDLE_FACTOR, staleFactor: DEFAULT_STALE_FACTOR },
  console: { expectedIntervalSeconds: 172_800, idleFactor: DEFAULT_IDLE_FACTOR, staleFactor: DEFAULT_STALE_FACTOR },
  domain: { expectedIntervalSeconds: 604_800, idleFactor: DEFAULT_IDLE_FACTOR, staleFactor: DEFAULT_STALE_FACTOR },
  atlas: { expectedIntervalSeconds: 604_800, idleFactor: DEFAULT_IDLE_FACTOR, staleFactor: DEFAULT_STALE_FACTOR },
  // `steward` is deliberately absent: a human identity's silence is not decay,
  // and no interval has been justified by observation yet.
};

export function policyForLevel(level: AuditableLevel): HeartbeatPolicy | null {
  return LEVEL_HEARTBEAT_POLICY[level] ?? null;
}
