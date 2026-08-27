// Eyes — epistemic standing.
//
// Eyes does NOT invent a new standing model. Atlas already carries two:
//
//   * `research_epistemic_class` (DB enum, steward-research):
//     observed | reported | inferred | modelled | speculative
//   * `ProvenanceConfidence` (src/modules/software/types.ts):
//     declared | observed | inferred | mocked
//
// The commercial vocabulary the Eyes brief uses is a fifth-value set. Rather
// than duplicate a parallel ontology, this file declares the Eyes vocabulary
// once and provides total, explicit mappings onto both existing models. If a
// mapping is ever ambiguous it maps DOWN (toward less certainty), never up.
//
// Typed absence is imported from the C17 model, not redefined.

import type { AbsenceKind, ProvenanceConfidence } from "@/modules/software/types";

export type { AbsenceKind };

/**
 * What kind of knowing produced a statement.
 *
 * - `observed`  — the adapter directly saw it in the source system.
 * - `derived`   — computed deterministically from observations, no judgement.
 * - `asserted`  — a human said so. Recorded, not verified.
 * - `inferred`  — a lens reasoned beyond what it saw. Always defeasible.
 * - `unknown`   — Eyes does not know. Never coerced to anything else.
 */
export type EyesStanding = "observed" | "derived" | "asserted" | "inferred" | "unknown";

export const EYES_STANDINGS: readonly EyesStanding[] = [
  "observed",
  "derived",
  "asserted",
  "inferred",
  "unknown",
] as const;

/** Ordering used only to take the weakest standing of a set. Lower = weaker. */
const STANDING_RANK: Readonly<Record<EyesStanding, number>> = {
  unknown: 0,
  inferred: 1,
  asserted: 2,
  derived: 3,
  observed: 4,
};

/** The weakest standing in a set. An empty set is `unknown`, never `observed`. */
export function weakestStanding(values: readonly EyesStanding[]): EyesStanding {
  if (values.length === 0) return "unknown";
  return values.reduce((weakest, v) => (STANDING_RANK[v] < STANDING_RANK[weakest] ? v : weakest));
}

/**
 * A derived statement can never stand stronger than the evidence beneath it,
 * and it can never be reported as `observed` — Eyes did not see the conclusion,
 * it computed it.
 */
export function derivedFrom(evidence: readonly EyesStanding[]): EyesStanding {
  const floor = weakestStanding(evidence);
  if (floor === "unknown") return "unknown";
  return STANDING_RANK[floor] >= STANDING_RANK.derived ? "derived" : floor;
}

/** Atlas steward-research epistemic class. Total mapping, no defaults. */
export type ResearchEpistemicClass = "observed" | "reported" | "inferred" | "modelled" | "speculative";

export const TO_RESEARCH_CLASS: Readonly<Record<EyesStanding, ResearchEpistemicClass>> = {
  observed: "observed",
  derived: "modelled",
  asserted: "reported",
  inferred: "inferred",
  unknown: "speculative",
};

/** Software-hub provenance confidence. Total mapping, no defaults. */
export const TO_PROVENANCE_CONFIDENCE: Readonly<Record<EyesStanding, ProvenanceConfidence>> = {
  observed: "observed",
  derived: "inferred",
  asserted: "declared",
  inferred: "inferred",
  unknown: "inferred",
};

/** Synthetic/demo evidence is reported as `mocked` regardless of standing. */
export function toProvenanceConfidence(
  standing: EyesStanding,
  synthetic: boolean,
): ProvenanceConfidence {
  return synthetic ? "mocked" : TO_PROVENANCE_CONFIDENCE[standing];
}

export const STANDING_LABEL: Readonly<Record<EyesStanding, string>> = {
  observed: "Observed",
  derived: "Derived",
  asserted: "Asserted",
  inferred: "Inferred",
  unknown: "Unknown",
};

export const STANDING_EXPLANATION: Readonly<Record<EyesStanding, string>> = {
  observed: "An adapter saw this directly in the source system.",
  derived: "Computed deterministically from observations. No judgement was applied.",
  asserted: "A person stated this. Recorded as their claim, not verified by Eyes.",
  inferred: "A lens reasoned beyond what it saw. Treat as defeasible.",
  unknown: "Eyes does not know. This is not a nil, a zero or a negative finding.",
};
