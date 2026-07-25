// Identity Coherence Budget — pure evaluator.
//
// Answers: given an identity's current scope, trust, and attention, should a
// proposed scope extension be absorbed (`extend`), handed off (`delegate`),
// or deferred (`hold`)?
//
// Pure function. No I/O. No storage. Safe on server and client.
// See ../DOCTRINE.md for the Policy-layer framing.

import type { CoherenceDecision, CoherenceInput, CoherenceRecommendation } from "../types";

const DEFAULT_SOFT_CEILING = 7;

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function evaluateCoherenceBudget(input: CoherenceInput): CoherenceDecision {
  const softCeiling = input.softCeiling ?? DEFAULT_SOFT_CEILING;
  const heterogeneity = clamp01(input.heterogeneity ?? 0.3);

  const totalScope = Math.max(0, input.currentScopeCount) + Math.max(0, input.proposedScopeCount);

  // Heterogeneity multiplies effective load: dissimilar scopes cost more attention.
  // At heterogeneity=0, load == totalScope/softCeiling. At heterogeneity=1, load doubles.
  const heterogeneityMultiplier = 1 + heterogeneity;
  const scopeLoad = (totalScope * heterogeneityMultiplier) / softCeiling;

  const trustKnown = typeof input.trust === "number";
  const attentionKnown = typeof input.attention === "number";
  const trust = trustKnown ? clamp01(input.trust as number) : null;
  const attention = attentionKnown ? clamp01(input.attention as number) : null;

  // Effective capacity is the product of trust and attention (both required
  // to sustain coherence). Unknowns default to 0.5 for projection but drop
  // confidence sharply — the evaluator prefers `hold` when signals are thin.
  const effectiveTrust = trust ?? 0.5;
  const effectiveAttention = attention ?? 0.5;
  const capacity = effectiveTrust * effectiveAttention; // in [0,1]

  // projectedLoad > 1 means the identity is over its coherence budget.
  // Dividing by capacity models "less trust/attention = less headroom."
  const projectedLoad = capacity > 0 ? scopeLoad / capacity : Number.POSITIVE_INFINITY;
  const headroom = 1 - projectedLoad;

  // Confidence: full when both signals known, halved per unknown.
  let confidence = 1;
  if (!trustKnown) confidence *= 0.5;
  if (!attentionKnown) confidence *= 0.5;

  let recommendation: CoherenceRecommendation;
  let reason: string;

  if (confidence < 0.5) {
    recommendation = "hold";
    reason =
      "Insufficient signal to decide — trust and/or attention are unknown. " +
      "Gather evidence (C3 trust metrics, salience) before extending or delegating.";
  } else if (projectedLoad <= 0.85) {
    recommendation = "extend";
    reason =
      `Identity has headroom (${(headroom * 100).toFixed(0)}%). ` +
      `Coherence budget absorbs the proposed scope.`;
  } else if (projectedLoad >= 1.15) {
    recommendation = "delegate";
    reason =
      `Identity is over budget (load ${projectedLoad.toFixed(2)}). ` +
      `Delegate the new scope to a bounded identity — extension will degrade credibility.`;
  } else {
    // 0.85 < projectedLoad < 1.15 — the fragile band.
    recommendation = "hold";
    reason =
      `Identity is at the coherence edge (load ${projectedLoad.toFixed(2)}). ` +
      `Hold: neither extension nor delegation is clearly correct. Re-evaluate after next observation.`;
  }

  return {
    identity: input.identity,
    recommendation,
    projectedLoad: Number.isFinite(projectedLoad) ? Number(projectedLoad.toFixed(3)) : projectedLoad,
    headroom: Number.isFinite(headroom) ? Number(headroom.toFixed(3)) : headroom,
    confidence: Number(confidence.toFixed(3)),
    reason,
    factors: {
      scopeLoad: Number(scopeLoad.toFixed(3)),
      trust,
      attention,
      heterogeneity,
      softCeiling,
    },
  };
}
