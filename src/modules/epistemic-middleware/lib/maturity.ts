// Fruit Maturity Principle — structural completion is not experiential maturity.
//
// Architecture is the vessel. Evidence is the juice. This reading is orthogonal
// to the pipeline: it never changes a gate, a threshold or the confidence
// formula. It only says how much reality has actually flowed through.

import type { MaturityAssessment, MaturityBand, PropositionRecord } from "../types";

/** Lower bound of accumulated evidence weight required for each band. */
export const MATURITY_THRESHOLDS: Readonly<Record<Exclude<MaturityBand, "green">, number>> = {
  forming: 6,
  ripening: 14,
  seasoned: 36,
};

const BAND_REASON: Readonly<Record<MaturityBand, string>> = {
  green:
    "Structurally it may look formed, but almost no reality has passed through it yet. The juice has not developed.",
  forming:
    "Reality has begun to accumulate. Enough to be interesting, nowhere near enough to justify deep confidence.",
  ripening:
    "A meaningful season of interaction has passed: predictions resolved in both directions and revisions recorded.",
  seasoned:
    "Sustained interaction across many cycles. Mature enough that its failure modes are known, not merely imagined.",
};

/**
 * Evidence weight. Resolved predictions and discovered failure modes count for
 * more than raw observations because they cost more to obtain. Contradictions
 * count *toward* maturity — finding out you were wrong is interaction with
 * reality — while lowering confidence elsewhere. Nothing here feeds confidence.
 */
function evidenceWeight(p: PropositionRecord): number {
  const observations = (p.supportingObservations ?? 0) + (p.contradictingObservations ?? 0);
  const resolved = (p.predictionsSucceeded ?? 0) + (p.predictionsFailed ?? 0);
  const failureModes = p.failureModesDiscovered ?? 0;
  const revisions = p.revisions ?? 0;
  return observations + resolved * 3 + failureModes * 3 + revisions * 2;
}

export function assessMaturity(p: PropositionRecord): MaturityAssessment {
  const observations = (p.supportingObservations ?? 0) + (p.contradictingObservations ?? 0);
  const predictionsResolved = (p.predictionsSucceeded ?? 0) + (p.predictionsFailed ?? 0);
  const contradictionsFound = p.contradictingObservations ?? 0;
  const failureModesDiscovered = p.failureModesDiscovered ?? 0;
  const revisions = p.revisions ?? 0;
  const weight = evidenceWeight(p);

  let band: MaturityBand = "green";
  if (weight >= MATURITY_THRESHOLDS.seasoned) band = "seasoned";
  else if (weight >= MATURITY_THRESHOLDS.ripening) band = "ripening";
  else if (weight >= MATURITY_THRESHOLDS.forming) band = "forming";

  // A framework that has never been revised and has never discovered a failure
  // mode has not yet been through a season, whatever its raw counts say.
  if (band === "seasoned" && revisions === 0 && failureModesDiscovered === 0) {
    band = "ripening";
  }

  return {
    id: p.id,
    band,
    evidenceWeight: weight,
    observations,
    predictionsResolved,
    contradictionsFound,
    failureModesDiscovered,
    revisions,
    lastReviewedAt: p.lastReviewedAt ?? null,
    structuralCompletionIsNotMaturity: true,
    reason: BAND_REASON[band],
  };
}
