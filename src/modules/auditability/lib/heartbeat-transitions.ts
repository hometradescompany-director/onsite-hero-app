// Universal heartbeat transitions — pure planner.
//
// `deriveHeartbeat` tells us what a body *is* now. This turns a change of rung
// into the event a subscriber can react to, for any level, exactly the way the
// device registry already does for devices.
//
// Idempotency without new schema: the dedup key is
// `heartbeat:<kind>:<id>:<liveness>:<lastObservedAt>`. The unique partial index
// on `system_events.dedup_key` means a repeated sweep over the same quiet body
// emits nothing; a fresh pulse changes `lastObservedAt`, so the next decay
// through the same rung emits exactly once.

import type { AdminEmitEvent } from "@/modules/steward/lib/admin-emit";
import type { Pillar } from "@/modules/steward/types";
import {
  DEGRADED_LIVENESS,
  PRECEDING_RUNG,
  deriveHeartbeat,
  policyForLevel,
  type HeartbeatPolicy,
  type Liveness,
} from "./heartbeat";
import { levelOf } from "../contract";

export interface HeartbeatSubject {
  kind: string;
  id: string;
  label?: string;
  lastObservedAt: string | null;
  /** Overrides the level default. */
  policy?: HeartbeatPolicy;
  pillar?: Pillar;
}

export interface HeartbeatTransition {
  kind: string;
  id: string;
  label: string;
  from: Liveness;
  to: Liveness;
  ageSeconds: number | null;
  overdueFactor: number | null;
  expectedIntervalSeconds: number;
  lastObservedAt: string | null;
  dedupKey: string;
}

export function heartbeatDedupKey(
  kind: string,
  id: string,
  liveness: Liveness,
  lastObservedAt: string | null,
): string {
  return `heartbeat:${kind}:${id}:${liveness}:${lastObservedAt ?? "_"}`;
}

/**
 * Pure: plan the transitions worth announcing across a set of bodies.
 * A body whose level declares no expected interval is skipped — unobserved,
 * not assumed healthy and not assumed silent.
 */
export function planHeartbeatTransitions(
  subjects: HeartbeatSubject[],
  now: Date = new Date(),
): HeartbeatTransition[] {
  const out: HeartbeatTransition[] = [];

  for (const s of subjects) {
    const policy = s.policy ?? policyForLevel(levelOf(s.kind));
    if (!policy) continue;

    const reading = deriveHeartbeat({ lastObservedAt: s.lastObservedAt, policy, now });
    if (!DEGRADED_LIVENESS.includes(reading.liveness)) continue;

    out.push({
      kind: s.kind,
      id: s.id,
      label: s.label ?? s.id,
      from: PRECEDING_RUNG[reading.liveness] ?? "idle",
      to: reading.liveness,
      ageSeconds: reading.ageSeconds,
      overdueFactor: reading.overdueFactor,
      expectedIntervalSeconds: reading.expectedIntervalSeconds,
      lastObservedAt: s.lastObservedAt,
      dedupKey: heartbeatDedupKey(s.kind, s.id, reading.liveness, s.lastObservedAt),
    });
  }

  return out;
}

/** Pure: map a planned transition onto the event spine's emission shape. */
export function heartbeatTransitionToEvent(
  t: HeartbeatTransition,
  pillar: Pillar = "steward",
): AdminEmitEvent {
  return {
    name: "system.liveness_changed",
    pillar,
    cellKind: t.kind,
    cellId: t.id,
    dedupKey: t.dedupKey,
    payload: {
      label: t.label,
      from: t.from,
      to: t.to,
      age_seconds: t.ageSeconds,
      overdue_factor: t.overdueFactor === null ? null : Math.round(t.overdueFactor * 100) / 100,
      expected_interval_seconds: t.expectedIntervalSeconds,
      last_observed_at: t.lastObservedAt,
    },
  };
}

export function planHeartbeatEvents(
  subjects: HeartbeatSubject[],
  now: Date = new Date(),
): AdminEmitEvent[] {
  return planHeartbeatTransitions(subjects, now).map((t) =>
    heartbeatTransitionToEvent(t, subjects.find((s) => s.id === t.id)?.pillar ?? "steward"),
  );
}
