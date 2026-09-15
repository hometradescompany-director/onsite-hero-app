// Canonical deferred-seed projection — public barrel. Inspection only.

export * from "./types";
export {
  SEED_REGISTER, seedById, seedByAlias, divergentSeeds,
  GUARD_SOURCE, deferralEvidence, unevidencedDeferrals, circularEvidenceSeeds,
  type DeferralEvidence,
} from "./register";
export {
  ARCHITECTURE_IDENTITY_REGISTER,
  SEED_STATE_REGISTER,
  IDENTITY_REGISTER_NAME,
  IDENTITY_REGISTER_VERSION,
  identityById,
  identityRegisterViolations,
  seedState,
  type ArchitectureIdentityRecord,
  type SeedStateRecord,
} from "./identities";
export { seedCoverage, coverageSummary } from "./coverage";

export {
  SEED_PROMOTION_RECEIPTS,
  promotionForSeed,
  type SeedPromotionReceipt,
  type PromotionScope,
} from "./promotions";

export {
  SEED_TRANSITIONS,
  transitionById,
  transitionsForSeed,
  type SeedTransitionKind,
  type SeedTransitionRecord,
} from "./transitions";
