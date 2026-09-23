// Epistemic Middleware — the process that sits between curiosity and belief.
// Pure functions only. No storage, no events, no autonomous action.
// See DOCTRINE.md and mem://doctrine/epistemic-middleware.

export * from "./types";
export {
  assessPipeline,
  PIPELINE_STAGES,
  NON_EVIDENTIAL_APPEALS,
  RESEARCH_POSTURE_QUESTIONS,
} from "./lib/pipeline";
export { triageProposition } from "./lib/economics";
export { assessMaturity, MATURITY_THRESHOLDS } from "./lib/maturity";
export { scoreDoctrineCandidate } from "./lib/score";
export {
  buildScoreboard,
  AUDIT_WINDOW_DAYS,
  ATLAS_SELF_ENTRY_FRAMEWORK,
  MIDDLEWARE_SELF_ENTRY_FRAMEWORK,
} from "./lib/scoreboard";
export { assessArtifactStewardship } from "./lib/museum";
export { assessMetaphorDescent, DESCENT_LAYERS } from "./lib/descent";
export { compareScores, type ScoreComparison } from "./lib/replay";
export {
  OUTCOME_KINDS,
  applyOutcomes,
  emptyTally,
  latestOutcomeAt,
  tallyOutcomes,
  type OutcomeKind,
  type OutcomeTally,
  type PropositionOutcome,
} from "./lib/outcomes";

