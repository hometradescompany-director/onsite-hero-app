// Saint Nick Protocol — packaged distribution of an accepted development.
// Pure functions only. No storage, no events, no autonomous delivery.
// See DOCTRINE.md and mem://doctrine/saint-nick-protocol.

export * from "./types";
export { planDistribution, reconcileDelivery, withheldByReason } from "./lib/distribution";
