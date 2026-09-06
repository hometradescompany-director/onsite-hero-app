// Migration rehearsal — public barrel. Inspection only.

export * from "./types";
export { EXPECTED_FIXTURES, SEARCHED_LOCATIONS, buildFixtureCoverage } from "./fixtures";
export { DEFERRED_SEEDS, PRODUCT_BOUNDARIES, evaluateHardStops } from "./hard-stops";
export { buildOrdering } from "./ordering";
export { detectOrphans } from "./orphans";
export { rehearseMigration, type RehearsalInput } from "./engine";
export { resolveContext, type RehearsalContext, type RehearsalContextOverrides } from "./context";

/** Canonical demonstration instant, so the surface and tests agree. */
export const DEMONSTRATION_REHEARSAL_AT = "2026-09-03T00:00:00.000Z";
