// Holons — public barrel.
//
// Naming succession: "Companions" is the historical product/UI name and remains
// a provenance alias. "Holons" is the active planning and user-facing name.
// Internal module/schema names under src/modules/companions and
// public.entity_register keep their lineage on purpose — see
// docs/integration/companions-to-holons-reconciliation-2026-08-29.md.

export * from "./stages";
export * from "./taxonomy";
export * from "./founding";

/** Search terms that must still retrieve the Holons surface. */
export const HOLON_SEARCH_ALIASES = ["holons", "companions", "gallery", "hall", "personas"] as const;
