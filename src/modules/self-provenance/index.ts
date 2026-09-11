// Atlas Self-Provenance Line — public surface.
// Projection + pure evaluator only. No storage, no I/O, no runtime authority.
// See mem/doctrine/self-provenance-line-incubation.md.

export * from "./types";
export {
  DEVELOPMENT_TIER_ORDER,
  DEVELOPMENT_TIER_REVIEW,
  evaluateDevelopmentStep,
  reviewProvenanceBlockers,
  tallyReviews,
} from "./lib/guardian";
export type {
  DevelopmentConsequenceTier,
  DevelopmentJudgement,
  DevelopmentReviewInput,
  DevelopmentStep,
  PanelConstitutionEvidence,
  ReviewPosition,
  ReviewRecord,
  ReviewRequirement,
  ReviewTally,
} from "./lib/guardian";

// Historical ingestion seam (pure surface only; server adapters not re-exported).
export * from "./historical-ingestion";
