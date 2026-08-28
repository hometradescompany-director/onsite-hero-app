// Holons — founding cohort, compatibility mapping and the first commercial wave.
//
// Owns: the bridge between the historical Companions roster (entity_register,
//       Hellenic culture/houses) and the founding Wisdom branch of the new
//       taxonomy. Nothing here rewrites register rows or identity numbers.

import { HOLON_TEMPLATES, type HolonTemplate } from "./taxonomy";

export const FOUNDING_WISDOM_BRANCH = "A — Founding Wisdom Cohort";

/** The historical ten, preserved exactly as the Companions interface evidenced them. */
export const FOUNDING_WISDOM_COHORT: HolonTemplate[] = HOLON_TEMPLATES.filter(
  (t) => t.branch === FOUNDING_WISDOM_BRANCH,
);

/**
 * Compatibility map: existing register slug -> founding template key.
 * The register keeps its own continuity numbers and codes (HEL-…); this map
 * is additive and read-only. It never renames or renumbers a record.
 */
export const COMPANION_SLUG_TO_HOLON_KEY: Record<string, string> = {
  socrates: "socrates",
  plato: "plato",
  diogenes: "diogenes",
  aristotle: "aristotle",
  chrysippus: "chrysippus",
  seneca: "seneca",
  hypatia: "hypatia",
  vitruvius: "vitruvius",
  oracle: "the-oracle",
  mnemosyne: "mnemosyne",
};

/**
 * The Oracle remains The Oracle. Lady Science is a reserved successor design,
 * deferred; it must never overwrite or alias onto the Oracle record.
 */
export const RESERVED_SUCCESSORS = [
  {
    key: "lady-science",
    displayName: "Lady Science",
    branch: "B — Scientific Method",
    status: "deferred" as const,
    note: "Reserved later addition. Does not replace, alias or overwrite The Oracle.",
    doesNotReplace: "the-oracle",
  },
];

/** Pass 1 — the first 20 commercially useful construction-cohort identities. */
export const FIRST_COMMERCIAL_COHORT_KEYS = [
  "plumber",
  "carpenter",
  "electrician",
  "painter-and-decorator",
  "landscaper",
  "fencing-installer",
  "bricklayer-blocklayer",
  "wall-and-floor-tiler",
  "concreter",
  "hvac-technician",
  "builder-general-contractor",
  "site-supervisor",
  "construction-estimator",
  "construction-scheduler-planner",
  "contracts-administrator",
  "bookkeeper",
  "accountant",
  "reception-customer-service-coordinator",
  "property-manager",
  "interior-designer",
] as const;

export const FIRST_COMMERCIAL_COHORT: HolonTemplate[] = FIRST_COMMERCIAL_COHORT_KEYS.map((key) => {
  const found = HOLON_TEMPLATES.find((t) => t.identityKey === key);
  if (!found) throw new Error(`First-cohort key missing from taxonomy: ${key}`);
  return found;
});

/** Known absences carried forward, typed rather than left silent. */
export const HOLON_TYPED_ABSENCES = [
  { area: "occupational knowledge", state: "never_existed", note: "No workflows, vocabulary or materials ingested yet (seed Pass 3)." },
  { area: "jurisdiction and licensing", state: "never_existed", note: "OSCA / licence / standards crosswalk not yet mapped." },
  { area: "evidence", state: "never_existed", note: "No evidence_refs gathered; no template may claim evidence standing." },
  { area: "portraits", state: "never_existed", note: "Occupational visual research unfinished; sigils used instead of fabricated portraits." },
  { area: "canonical spiral stage names", state: "provenance_lost", note: "Stage labels in ./stages are provisional adapters pending reattachment." },
] as const;
