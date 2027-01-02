// Atlas provenance intake — public barrel (pure only).
// Server modules (*.server.ts) are deliberately not re-exported.

export * from "./types";
export { captureTimeCandidateFromFilename } from "./capture-time";
export { custodyFilename } from "./object-naming";
export { buildManifest, pendingEntry, annotateDuplicates } from "./manifest";
export { MARKDOWN_CUSTODY_MANIFEST_KIND, parseMarkdownCustodyManifest } from "./markdown";
export type {
  MarkdownAuthorisation,
  MarkdownCustodyManifest,
  MarkdownManifestInput,
  MarkdownSourceIdentity,
  MarkdownSourceProvider,
  MarkdownSourceTimes,
} from "./markdown";
export { reconcileDiamondWorkReceipts } from "./diamond-receipt";
export type {
  DiamondReceiptRelationship,
  EvidenceTarget,
  EvidenceTargetKind,
  GitHubWorkReceipt,
  GitHubWorkReceiptKind,
} from "./diamond-receipt";
export {
  CHAT_TURN_CAPTURE_KIND,
  CHAT_TURN_CAPTURE_EVENT,
  chatTurnDedupKey,
  normalizeChatTurnCapture,
} from "./chat-turn";
export type {
  ChatTurnCaptureInput,
  ChatTurnCaptureReceipt,
  ChatTurnRole,
  ChatTurnSourceRef,
  ChatTurnSourceProvider,
  NormalizedChatTurnCaptureInput,
  SourceIdentityStanding,
  SourceTimeStanding,
} from "./chat-turn";
export {
  DRIVE_READONLY_SCOPE,
  DRIVE_READ_ONLY_VERBS,
  FORBIDDEN_DRIVE_VERB_STEMS,
} from "./drive-readonly.contract";
export type { DriveReadOnlyAdapter } from "./drive-readonly.contract";
export * from "./archive-spectrum";
