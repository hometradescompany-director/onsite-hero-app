// Canonical deferred-seed projection — public barrel. Inspection only.

export * from "./types";
export { SEED_REGISTER, seedById, seedByAlias, divergentSeeds } from "./register";
export { seedCoverage, coverageSummary } from "./coverage";
export {
  SEED_PROMOTION_RECEIPTS,
  promotionForSeed,
  type SeedPromotionReceipt,
  type PromotionScope,
} from "./promotions";
