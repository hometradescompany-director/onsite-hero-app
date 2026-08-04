export * from "./types";
export * from "./registry";
export {
  listDevices,
  getDevice,
  registerDevice,
  trustDevice,
  revokeDevice,
  updateDevice,
  recordDeviceHeartbeat,
  sweepDeviceLiveness,
} from "./lib/devices.functions";
export {
  deriveFreshness,
  deriveTrust,
  summariseFleet,
  expectedIntervalSeconds,
  formatAge,
  type Liveness,
  type TrustStanding,
  type FreshnessReading,
  type TrustReading,
  type FleetSummary,
} from "./lib/freshness";
export {
  planLivenessTransitions,
  planLivenessEvents,
  transitionToEvent,
  dedupKeyFor,
  DEGRADED_LIVENESS,
  type LivenessTransition,
} from "./lib/liveness-transitions";
export {
  DECAY_EVENT_NAMES,
  patternMatches,
  subscribersFor,
  toAuditEntry,
  buildDecayAudit,
  type DecayAuditEntry,
  type DecaySubscriber,
  type SubscriptionRecord,
} from "./lib/decay-audit";
export { listDeviceDecayAudit } from "./lib/audit.functions";
