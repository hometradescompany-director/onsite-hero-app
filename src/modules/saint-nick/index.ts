// Saint Nick Protocol — packaged distribution of an accepted development.
// Pure functions only. No storage, no events, no autonomous delivery.
// See DOCTRINE.md and mem://doctrine/saint-nick-protocol.

export * from "./types";
export { planDistribution, reconcileDelivery, withheldByReason } from "./lib/distribution";
export { PROMOTION_ORDER, assessEligibility, promote, reachOf } from "./lib/eligibility";
export { sealDistribution, thankYouLedger, windowState } from "./lib/package";
export type { SealOptions } from "./lib/package";
export * as chimney from "./lib/chimney";
export {
  planWisdomDistribution,
  holonRecipient,
  toDevelopment,
  renderWithProvenance,
  assertNoAuthorityGranted,
  standingAfterDelivery,
  sectorCapability,
  WISDOM_GIFT_KIND,
  CAPABILITY_RECEIVE_KNOWLEDGE,
} from "./lib/wisdom";
export type {
  EpistemicStanding,
  ProvenanceIndex,
  SourceRef,
  WisdomDistributionPlan,
  WisdomFacet,
  WisdomForm,
  WisdomPackage,
} from "./lib/wisdom";
export {
  candidateKnowledgeFrom,
  corpusSourceFrom,
  DEMONSTRATION_CORPUS,
  externalThreeBusinessCorpus,
  facetFromEvent,
  ingestCorpus,
  THREE_BUSINESS_CORPUS_ABSENCE,
} from "./lib/synthetic-corpus";
export type {
  BusinessProfile,
  BusinessShape,
  CorpusSource,
  SyntheticCorpus,
  WorkDayRecord,
  WorkEventRecord,
} from "./lib/synthetic-corpus";
