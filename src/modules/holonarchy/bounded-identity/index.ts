// Bounded identity (Part Four-A) — public barrel. Inspection only.

export * from "./types";
export { digest, stableStringify } from "./digest";
export {
  authorityFromGraph,
  holonCoreFromHubCore,
  holonCoreFromHolonRecord,
  holonCoreFromSubject,
  claimsHubAncestry,
  usesOnlySupportedFields,
} from "./derive";
export { representativeIdentities, a1a1Identifiable } from "./identities";
export { runCompatibilityHarness, exerciseRollback, type HarnessResult } from "./harness";
export {
  buildResolutionReceipt,
  governingState,
  originalClaim,
  RESOLUTION_RECEIPT_ID,
  RESOLUTION_AT,
} from "./receipt";
export {
  APPOINTMENT_EVENT,
  APPOINTMENT_EVENT_ID,
  SUCCESSOR_RECEIPT_ID,
  RATIFICATION_AT,
  APPOINTMENT_AT,
  buildSuccessorReceipt,
  exerciseRatificationRollback,
  governingReceiptId,
  stewardField,
  decisionActorField,
  type SuccessorReceiptOptions,
} from "./ratification";
