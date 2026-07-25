// Identity Coherence Budget — shared types. See DOCTRINE.md.
// Policy-layer candidate. No storage. Pure evaluation over caller-supplied inputs.

export type CoherenceRecommendation = "extend" | "delegate" | "hold";

/** Inputs describing an identity's current load and the proposed new scope. */
export interface CoherenceInput {
  /** Stable identity key (registry kind + id, agent name, role, etc.). */
  identity: string;
  /** Count of distinct scopes/domains the identity already spans. */
  currentScopeCount: number;
  /** Additional scopes the caller is proposing to attach. */
  proposedScopeCount: number;
  /**
   * Credibility in [0,1]. Provisional until C3 (trust-as-measured) ratifies.
   * Undefined = unknown; evaluator biases toward `hold`.
   */
  trust?: number;
  /**
   * Attention/salience budget in [0,1]. Provisional until Salience ratifies.
   * Undefined = unknown; evaluator biases toward `hold`.
   */
  attention?: number;
  /**
   * Optional heterogeneity in [0,1]. 0 = all scopes similar, 1 = maximally
   * dissimilar. Heterogeneity consumes budget faster than raw count.
   */
  heterogeneity?: number;
  /** Soft ceiling on scope units before delegation is preferred. Default 7. */
  softCeiling?: number;
}

export interface CoherenceDecision {
  identity: string;
  recommendation: CoherenceRecommendation;
  /** Budget consumed after the proposed extension, in [0, +∞). >1 = over budget. */
  projectedLoad: number;
  /** Available headroom in [−∞, 1]. Negative = over budget. */
  headroom: number;
  /** Confidence in [0,1] — reduced when trust or attention are unknown. */
  confidence: number;
  /** Human-readable rationale surfaced by callers/UI. */
  reason: string;
  /** Structured factors for logging / future Threshold Observer. */
  factors: {
    scopeLoad: number;
    trust: number | null;
    attention: number | null;
    heterogeneity: number;
    softCeiling: number;
  };
}
