// Atlas governed knowledge — public barrel. See DOCTRINE.md.
export {
  allowedReviewStates,
  buildKnowledgeResponse,
  readConfidence,
  toKnowledgeItem,
} from "./lib/contract";
export type { ClaimRow, DomainState, SourceRow } from "./lib/contract";
export {
  ATLAS_KNOWLEDGE_CONTRACT,
  SUPPORTED_CONTRACTS,
  KnowledgeContractError,
  parseKnowledgeRequest,
  isEvidenceBacked,
  toSimpleConfidence,
} from "@/contracts/atlas-knowledge/v1";
export type {
  ConfidenceReading, EvidenceType, ExposedReviewState, KnowledgeItem,
  KnowledgeQuery, KnowledgeRequest, KnowledgeResponse, ProvenanceReference,
  UnavailableNote,
} from "@/contracts/atlas-knowledge/v1";
