// Eyes — public surface. See ./DOCTRINE.md.
//
// Eyes is observation-first and read-only. Nothing exported here can write to a
// source system.

export * from "./contracts/standing";
export * from "./contracts/observation-adapter.v1";
export * from "./contracts/lens-result.v1";
export * from "./contracts/recommendation.v1";
export * from "./maturity";
export * from "./engine";
export { ANALYST_LENSES, LENS_BY_ID } from "./lenses";
export { createSyntheticAdapter, DEMO_PROFILES, type SyntheticProfile } from "./adapters/synthetic-console";
