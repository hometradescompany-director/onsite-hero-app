// Steward Research — public module surface.
export * from "./types";
export { RESEARCH_EVENT_NAMES } from "./registry";
export {
  DIMENSION_KEYS, DIMENSION_LABELS, aggregateConfidence,
  normaliseDimensions, confidenceBand,
} from "./lib/epistemics";
export { buildCounterModel, isPresentable } from "./lib/counter-model";
export {
  listMissions, getMissionWorkspace, createMission,
  proposeBoundary, reviewBoundary, setRunStage, setRunPaused,
} from "./lib/missions.functions";
export {
  assertRunActive, isProhibitedPromotion, normaliseAlias, resolveIdentity,
  PROHIBITED_PROMOTION_TYPES,
} from "./lib/guards";
export { registerSource } from "./lib/sources.functions";
export { verifySourceFingerprint } from "./lib/verification.functions";
export {
  classifyFormat, detectLicense, assessEligibility,
} from "./lib/eligibility";
export type { FormatKind, Eligibility, LicenseFinding, EligibilityVerdict } from "./lib/eligibility";
export { recordClaim, reviseClaim, recordUnknown } from "./lib/claims.functions";
export {
  listIdentities, reconcileIdentity, listResearchRelationships, proposeRelationship,
  listIdentityPlaces, setIdentityPlace,
} from "./lib/identities.functions";
export { answerFromResearch } from "./lib/answers.functions";
export type { ResearchAnswer, AnswerCitation } from "./lib/answers.functions";
export { runModel } from "./lib/models.functions";
export { submitPromotion, reviewPromotion, CANDIDATE_TYPES } from "./lib/promotion.functions";
export { buildResearchCausalityContribution } from "./causality-contribution";
