// Universal Registry Framework — public barrel.
export * from "./types";
export * from "./contract";
export { REGISTRY_MANIFEST, getRegistry } from "./manifest";
export { validateManifest, registerKnownTables } from "./validate";
export {
  listRegistries, getRegistryDetail, syncRegistryManifest,
} from "./lib/manifest.functions";
export {
  recordProvenance, listProvenance,
} from "./lib/provenance.functions";
export {
  listSubscriptions, upsertSubscription,
} from "./lib/subscriptions.functions";
export {
  getRegistryHealth, listTablesMissingEventTriggers,
} from "./lib/health.functions";
export { birthRegistry } from "./lib/birth.functions";
export { setRegistryStatus, graduateRegistry } from "./lib/status.functions";
