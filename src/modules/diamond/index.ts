// Diamond — security specialisation of the Threshold Guardian.
// Public surface. See DOCTRINE.md.

export * from "./types";
export { evaluateDiamondAction, TIER_APPROVAL } from "./lib/guardian";
export { PROBES, PROBE_BY_ID, PASSIVE_BASELINE, totalRequestCost } from "./lib/probes";
export {
  canTransition,
  clampConfidence,
  reportedSeverity,
  severityRank,
  STANDING_TRANSITIONS,
  CONFIDENCE_CEILING,
} from "./lib/findings";
export {
  abortRun,
  checkEnvelope,
  clampEnvelope,
  newEnvelopeState,
  noteRequestFinished,
  noteRequestStarted,
} from "./lib/envelope";
export { hostMatches, scopeIsOverBroad, urlInScope } from "./lib/scope";
export { executeRun, interpret, defaultFetcher } from "./lib/executor";
export type { ExecutedRun, Fetcher, HttpProbeResponse, RunPlan } from "./lib/executor";
export {
  abortDiamond,
  attestDiamondOwnership,
  listDiamondRunResults,
  listDiamondState,
  openDiamondRemediation,
  registerDiamondTarget,
  retestDiamondFinding,
  revokeDiamondAttestation,
  runDiamondAssessment,
  setDiamondEmergencyStop,
  loadDiamondRun,
  listDiamondApprovals,
  grantDiamondTierApproval,
  revokeDiamondTierApproval,
  recordDiamondRemediationFix,
  assessAtlasPrePublication,
} from "./lib/diamond.functions";
export {
  approvalRequirement,
  approvalStanding,
  activeApproval,
  checkApprovalGrant,
  grantableTiers,
  toTierApproval,
} from "./lib/approvals";
export type { ApprovalRow } from "./lib/approvals";
export { buildDiamondReportHtml, reportFilename } from "./lib/report";
export type { PrePublicationReport, ReportRunDetail } from "./lib/report";
export {
  assessDeploymentSurface,
  buildSelfTarget,
  ATLAS_SELF_TARGET_LABEL,
} from "./lib/self-assessment";
export type { PrePublicationVerdict } from "./lib/self-assessment";
