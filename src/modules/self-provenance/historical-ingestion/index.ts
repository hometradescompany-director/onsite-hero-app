// Historical ingestion — public surface (pure only).
// Server modules (*.server.ts) are deliberately not re-exported.

export * from "./types";
export { verifyCustodyEntry, verifiedCustodyEntries } from "./custody-gate";
export type { CustodyVerdict } from "./custody-gate";
export {
  CATEGORY_PATTERNS,
  DEFAULT_CLASSIFICATION_POLICY,
  DEFAULT_SKIPPED_CATEGORIES,
  classifyByFilename,
  isSkippedCategory,
} from "./classify";
export type { ClassificationPolicy } from "./classify";
export { screenText } from "./privacy";
export type { PrivacyVerdict } from "./privacy";
export {
  INTERPRETATION_SCHEMA,
  INTERPRETER_DEFAULT_MODEL,
  INTERPRETER_SYSTEM_INSTRUCTION,
  validateInterpretation,
} from "./interpreter";
export type {
  ImageInterpreter,
  InterpretationRequest,
  InterpretationResult,
  RawInterpretation,
} from "./interpreter";
export { EXTERNAL_CORROBORATION_SEAMS, reconcile } from "./reconcile";
export type { ReconciliationInput, ReconciliationResult } from "./reconcile";
export { buildCandidate } from "./pipeline";
export type { BuildCandidateInput, BuildCandidateResult } from "./pipeline";
export {
  HISTORICAL_EVENT_PILLAR,
  HISTORICAL_INGESTION_RUN_EVENT,
  HISTORICAL_TRANSITION_EVENT,
  applyEmissionDecision,
  buildHistoricalEvent,
  decideEmission,
  dedupKeyFor,
} from "./emission";
export type { EmissionDecision, HistoricalEventRow } from "./emission";
export { accountCalibration, selectCalibrationSample } from "./calibration";
export type { CalibrationSelection } from "./calibration";
export { projectSelfProvenanceLine, toSelfTransition } from "./projection";
