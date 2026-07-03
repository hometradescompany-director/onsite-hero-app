// Cost Review & Price Change Impact — API-first module.
//
// Read side: aggregates cost_history / current_costs / dependency_map into
// review-shaped payloads for the Intelligence UI, Quote Builder, portal
// and future AI agents. Write side: draft-quote recalculation, snapshot
// preservation and duplication. Never touches accepted quotes or
// completed jobs — those snapshots are load-bearing history.
//
// See src/modules/relationships/DOCTRINE.md for why cost history lives in
// `cost_history` rather than in a new bespoke ledger.
export * from "./types";
export {
  listCostChanges,
  listCostWarnings,
  getEntityImpact,
  getDashboard,
  listDraftQuotesNeedingReview,
} from "./lib/queries.functions";
export {
  recalculateDraftQuote,
  preserveQuoteSnapshot,
  duplicateQuoteWithCurrentPricing,
  markImpactReviewed,
} from "./lib/actions.functions";
