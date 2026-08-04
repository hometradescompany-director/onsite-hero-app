// Liveness thresholds — the tunable half of heartbeat freshness.
//
// freshness.ts owns the *derivation*; this module owns the *policy* that
// derivation reads. Policy is per device kind, human-editable, validated
// before it is ever allowed near the ladder, and always falls back to the
// built-in defaults so an empty (or corrupt) table can never blind the fleet.

import type { DeviceKind } from "../types";

export type PolicyKind = DeviceKind | "unknown";

export const POLICY_KINDS: PolicyKind[] = [
  "sensor", "wearable", "ar_glasses", "mobile", "tablet", "desktop", "other", "unknown",
];

export const POLICY_KIND_LABELS: Record<PolicyKind, string> = {
  sensor: "Sensor",
  wearable: "Wearable",
  ar_glasses: "AR glasses",
  mobile: "Mobile",
  tablet: "Tablet",
  desktop: "Desktop",
  other: "Other",
  unknown: "Unclassified",
};

export interface LivenessPolicy {
  /** Seconds a device of this kind may go quiet before it is no longer `live`. */
  expectedIntervalSeconds: number;
  /** Overdue factor at which a device becomes `stale` (above `idle`). */
  idleFactor: number;
  /** Overdue factor at which a device becomes `silent` (above `stale`). */
  staleFactor: number;
}

export type LivenessPolicyMap = Record<PolicyKind, LivenessPolicy>;

/** Multiples of the expected interval that define each rung of the ladder. */
export const DEFAULT_IDLE_FACTOR = 3;
export const DEFAULT_STALE_FACTOR = 12;

const DEFAULT_INTERVALS: Record<PolicyKind, number> = {
  sensor: 300,        // 5 min — chatty by nature
  wearable: 900,      // 15 min
  ar_glasses: 900,
  mobile: 3_600,      // 1 h — sleeps aggressively
  tablet: 3_600,
  desktop: 14_400,    // 4 h
  other: 3_600,
  unknown: 3_600,
};

export const DEFAULT_POLICIES: LivenessPolicyMap = POLICY_KINDS.reduce((acc, kind) => {
  acc[kind] = {
    expectedIntervalSeconds: DEFAULT_INTERVALS[kind],
    idleFactor: DEFAULT_IDLE_FACTOR,
    staleFactor: DEFAULT_STALE_FACTOR,
  };
  return acc;
}, {} as LivenessPolicyMap);

export function defaultPolicyFor(kind: PolicyKind): LivenessPolicy {
  return { ...(DEFAULT_POLICIES[kind] ?? DEFAULT_POLICIES.unknown) };
}

// ---------------------------------------------------------------------------
// Validation — the same bounds the database CHECK constraints enforce, so the
// UI can refuse bad input before a round trip and the server can refuse it
// again before a write.
// ---------------------------------------------------------------------------

export const INTERVAL_MIN_S = 30;
export const INTERVAL_MAX_S = 604_800; // 7 days
export const FACTOR_MIN = 1.01;
export const IDLE_FACTOR_MAX = 1_000;
export const STALE_FACTOR_MAX = 10_000;

export type PolicyField = "expectedIntervalSeconds" | "idleFactor" | "staleFactor";

export type PolicyErrors = Partial<Record<PolicyField, string>>;

export function isPolicyKind(value: unknown): value is PolicyKind {
  return typeof value === "string" && (POLICY_KINDS as string[]).includes(value);
}

/** Pure: field-level validation. Empty object means the policy is safe to store. */
export function validatePolicy(policy: Partial<LivenessPolicy>): PolicyErrors {
  const errors: PolicyErrors = {};
  const { expectedIntervalSeconds: interval, idleFactor: idle, staleFactor: stale } = policy;

  if (typeof interval !== "number" || !Number.isFinite(interval)) {
    errors.expectedIntervalSeconds = "Enter a number of seconds.";
  } else if (!Number.isInteger(interval)) {
    errors.expectedIntervalSeconds = "Use whole seconds.";
  } else if (interval < INTERVAL_MIN_S || interval > INTERVAL_MAX_S) {
    errors.expectedIntervalSeconds = `Must be between ${INTERVAL_MIN_S}s and ${INTERVAL_MAX_S}s (7 days).`;
  }

  if (typeof idle !== "number" || !Number.isFinite(idle)) {
    errors.idleFactor = "Enter a multiplier.";
  } else if (idle < FACTOR_MIN || idle > IDLE_FACTOR_MAX) {
    errors.idleFactor = `Must be between ${FACTOR_MIN} and ${IDLE_FACTOR_MAX}.`;
  }

  if (typeof stale !== "number" || !Number.isFinite(stale)) {
    errors.staleFactor = "Enter a multiplier.";
  } else if (stale < FACTOR_MIN || stale > STALE_FACTOR_MAX) {
    errors.staleFactor = `Must be between ${FACTOR_MIN} and ${STALE_FACTOR_MAX}.`;
  } else if (typeof idle === "number" && Number.isFinite(idle) && stale <= idle) {
    errors.staleFactor = "Silent threshold must be greater than the stale threshold.";
  }

  return errors;
}

export function isPolicyValid(policy: Partial<LivenessPolicy>): boolean {
  return Object.keys(validatePolicy(policy)).length === 0;
}

/** Pure: accept a policy only if it validates, otherwise fall back to default. */
export function sanitisePolicy(kind: PolicyKind, policy: Partial<LivenessPolicy> | null | undefined): LivenessPolicy {
  if (!policy || !isPolicyValid(policy)) return defaultPolicyFor(kind);
  return {
    expectedIntervalSeconds: policy.expectedIntervalSeconds as number,
    idleFactor: policy.idleFactor as number,
    staleFactor: policy.staleFactor as number,
  };
}

/** Shape stored in `device_liveness_policies`. */
export interface LivenessPolicyRow {
  kind: string;
  expected_interval_seconds: number;
  idle_factor: number | string;
  stale_factor: number | string;
  updated_by?: string | null;
  updated_at?: string | null;
}

/**
 * Pure: fold stored rows over the built-in defaults. Unknown kinds and
 * invalid rows are ignored rather than trusted — policy can tune the ladder,
 * never break it.
 */
export function resolvePolicies(rows: LivenessPolicyRow[] | null | undefined): LivenessPolicyMap {
  const map: LivenessPolicyMap = POLICY_KINDS.reduce((acc, kind) => {
    acc[kind] = defaultPolicyFor(kind);
    return acc;
  }, {} as LivenessPolicyMap);

  for (const row of rows ?? []) {
    if (!isPolicyKind(row?.kind)) continue;
    const candidate: Partial<LivenessPolicy> = {
      expectedIntervalSeconds: Number(row.expected_interval_seconds),
      idleFactor: Number(row.idle_factor),
      staleFactor: Number(row.stale_factor),
    };
    if (!isPolicyValid(candidate)) continue;
    map[row.kind] = candidate as LivenessPolicy;
  }

  return map;
}

/** Pure: the policy in force for a device of this kind. */
export function policyFor(kind: DeviceKind | null, policies?: Partial<LivenessPolicyMap>): LivenessPolicy {
  const key: PolicyKind = isPolicyKind(kind) ? kind : "unknown";
  return policies?.[key] ?? policies?.unknown ?? defaultPolicyFor(key);
}

/** True when a policy differs from the built-in default for its kind. */
export function isCustomised(kind: PolicyKind, policy: LivenessPolicy): boolean {
  const d = defaultPolicyFor(kind);
  return (
    d.expectedIntervalSeconds !== policy.expectedIntervalSeconds ||
    d.idleFactor !== policy.idleFactor ||
    d.staleFactor !== policy.staleFactor
  );
}

/** Human-readable duration for the console, e.g. "4h" / "5m". */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return "—";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3_600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86_400) return `${+(seconds / 3_600).toFixed(1)}h`;
  return `${+(seconds / 86_400).toFixed(1)}d`;
}
