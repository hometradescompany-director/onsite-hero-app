// Real outcomes — the juice, recorded.
//
// Scoring stays pure. This module turns a ledger of things that actually
// happened into a delta over a PropositionRecord, so the next run is scored
// against reality rather than against the steward's memory of reality.
//
// An outcome is never a truth claim. A failed prediction and a discovered
// failure mode both *raise* maturity, because both are contact with reality;
// only the confidence formula upstream decides what that contact means.

import type { PropositionRecord } from "../types";

export const OUTCOME_KINDS = [
  "prediction_succeeded",
  "prediction_failed",
  "failure_mode_discovered",
  "revision",
  "supporting_observation",
  "contradicting_observation",
] as const;

export type OutcomeKind = (typeof OUTCOME_KINDS)[number];

export interface PropositionOutcome {
  propositionId: string;
  kind: OutcomeKind;
  /** What actually happened, in the steward's words. */
  notes?: string | null;
  /** ISO timestamp of when reality happened, not when it was typed. */
  occurredAt?: string | null;
}

export type OutcomeTally = Record<OutcomeKind, number>;

export function emptyTally(): OutcomeTally {
  return OUTCOME_KINDS.reduce((acc, k) => ({ ...acc, [k]: 0 }), {} as OutcomeTally);
}

export function tallyOutcomes(outcomes: readonly PropositionOutcome[]): OutcomeTally {
  return outcomes.reduce((acc, o) => {
    acc[o.kind] = (acc[o.kind] ?? 0) + 1;
    return acc;
  }, emptyTally());
}

/** Most recent occurrence across the ledger, or null when nothing is recorded. */
export function latestOutcomeAt(outcomes: readonly PropositionOutcome[]): string | null {
  const stamps = outcomes
    .map((o) => o.occurredAt)
    .filter((s): s is string => typeof s === "string" && s.length > 0)
    .sort();
  return stamps.length > 0 ? (stamps[stamps.length - 1] as string) : null;
}

/**
 * Fold recorded outcomes into a proposition. Counts are additive on top of
 * whatever the caller already asserted — the ledger can only ever add evidence,
 * never quietly erase a count the steward already stood behind.
 *
 * `predictionsMade` is raised to at least the number resolved, so a record can
 * never claim fewer predictions than reality has already answered.
 */
export function applyOutcomes(
  record: PropositionRecord,
  outcomes: readonly PropositionOutcome[],
): PropositionRecord {
  const relevant = outcomes.filter((o) => o.propositionId === record.id);
  if (relevant.length === 0) return record;

  const t = tallyOutcomes(relevant);
  const succeeded = (record.predictionsSucceeded ?? 0) + t.prediction_succeeded;
  const failed = (record.predictionsFailed ?? 0) + t.prediction_failed;
  const resolved = succeeded + failed;
  const lastAt = latestOutcomeAt(relevant);

  return {
    ...record,
    supportingObservations: (record.supportingObservations ?? 0) + t.supporting_observation,
    contradictingObservations:
      (record.contradictingObservations ?? 0) + t.contradicting_observation,
    predictionsSucceeded: succeeded,
    predictionsFailed: failed,
    predictionsMade: Math.max(record.predictionsMade ?? 0, resolved),
    failureModesDiscovered:
      (record.failureModesDiscovered ?? 0) + t.failure_mode_discovered,
    revisions: (record.revisions ?? 0) + t.revision,
    lastReviewedAt: lastAt ?? record.lastReviewedAt,
  };
}
