// Reconciliation — pure. Independent evidence supports or contradicts a claim.
//
// `corroborated` is a bonus, not a precondition: a single verified screenshot
// may still stand as a `derived` claim. A MATERIAL disagreement withholds.

import type {
  ContradictionRef,
  EligibilityState,
  EvidenceRef,
  HistoricalTransitionCandidate,
  IneligibilityReason,
} from "./types";

export interface ReconciliationInput {
  candidate: Pick<HistoricalTransitionCandidate, "summary" | "occurredAt"> & {
    identifiers?: string[];
  };
  evidence: readonly EvidenceRef[];
  contradictions?: readonly ContradictionRef[];
}

export interface ReconciliationResult {
  corroboratedBy: EvidenceRef[];
  contradictions: ContradictionRef[];
  unresolved: EvidenceRef[];
  eligibility: EligibilityState;
  reason: IneligibilityReason | null;
}

export function reconcile(input: ReconciliationInput): ReconciliationResult {
  const corroboratedBy = input.evidence.filter((e) => e.state === "available");
  const unresolved = input.evidence.filter((e) => e.state !== "available");
  const contradictions = [...(input.contradictions ?? [])];

  if (contradictions.some((c) => c.material)) {
    return {
      corroboratedBy,
      contradictions,
      unresolved,
      eligibility: "withheld",
      reason: "material_contradiction",
    };
  }

  return {
    corroboratedBy,
    contradictions,
    unresolved,
    eligibility: corroboratedBy.length > 0 ? "corroborated" : "recordable",
    reason: null,
  };
}

/** Declared adapter seams. No fabricated connector data. */
export const EXTERNAL_CORROBORATION_SEAMS = [
  { id: "lovable_history", state: "not_configured" as const },
  { id: "github_history", state: "not_configured" as const },
] as const;
