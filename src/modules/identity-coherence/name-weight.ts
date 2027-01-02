// Name Weight v1 — a read-only projection adjacent to the C11 coherence policy.
// Names are contextual labels, not identity, authority, worth or legal status.
// References: W3C SKOS lexical labels; Unicode UTS #39 identifier-security guidance.
import { evaluateProposedWork, INCUBATION_STATE, type IncubationState } from "../incubation";

export type NameWeight = "light" | "on_weight" | "overweight";

export interface ScopedName {
  identityRef: string;
  labelRef: string;
  label: string;
  kind: "contextual" | "official";
  scope: string;
  validFrom: number;
  validUntil?: number;
}

export interface NameObservation {
  identityRef: string;
  labelRef: string;
  scope: string;
  observedAt: number;
  sourceRef: string;
  evidenceRef: string;
  finding: "supports" | "contradicts";
}

export interface NameWeightInput {
  name: ScopedName;
  observations: readonly NameObservation[];
  otherNames: readonly ScopedName[];
  asOf: number;
  /** Explicit review horizon; no universal lifetime for a name. */
  maxAgeMs: number;
}

function active(name: ScopedName, at: number): boolean {
  return name.validFrom <= at && (name.validUntil === undefined || at < name.validUntil);
}

// Search comparison only; never rewrite the stored spelling or treat similarity as identity.
function comparisonKey(label: string): string {
  return label.normalize("NFC").trim().toLowerCase();
}

/** Assess the label in one context and one time window. No automatic rename or merge. */
export function assessNameWeight(
  input: NameWeightInput,
  incubationState: IncubationState = INCUBATION_STATE,
) {
  const { name, observations, otherNames, asOf, maxAgeMs } = input;
  if (
    !Number.isFinite(asOf) ||
    !Number.isFinite(maxAgeMs) ||
    maxAgeMs <= 0 ||
    (name.kind !== "contextual" && name.kind !== "official") ||
    !name.identityRef.trim() ||
    !name.labelRef.trim() ||
    !name.scope.trim() ||
    !name.label.trim() ||
    !Number.isFinite(name.validFrom) ||
    (name.validUntil !== undefined &&
      (!Number.isFinite(name.validUntil) || name.validUntil <= name.validFrom))
  ) {
    throw new Error("invalid name assessment context");
  }
  const relevant = observations.filter(
    (o) =>
      o.identityRef === name.identityRef &&
      o.labelRef === name.labelRef &&
      o.scope === name.scope &&
      Number.isFinite(o.observedAt) &&
      active(name, o.observedAt) &&
      o.observedAt <= asOf &&
      asOf - o.observedAt <= maxAgeMs &&
      o.sourceRef.trim() &&
      o.evidenceRef.trim(),
  );
  const support = relevant.filter((o) => o.finding === "supports");
  const contradiction = relevant.some((o) => o.finding === "contradicts");
  const sources = new Set(support.map((o) => o.sourceRef));
  const evidence = new Set(support.map((o) => o.evidenceRef));
  const collisions = otherNames
    .filter(
      (other) =>
        other.scope === name.scope &&
        other.identityRef !== name.identityRef &&
        active(other, asOf) &&
        comparisonKey(other.label) === comparisonKey(name.label),
    )
    .map((other) => other.labelRef);
  const reasons: string[] = [];
  let weight: NameWeight | null = "light";
  if (name.kind === "official") {
    weight = null;
    reasons.push("authority_managed_label");
  } else if (!active(name, asOf)) {
    reasons.push("outside_validity");
  } else if (contradiction || collisions.length > 0) {
    weight = "overweight";
    if (contradiction) reasons.push("contradictory_usage");
    if (collisions.length > 0) reasons.push("scope_collision");
  } else if (sources.size >= 2 && evidence.size >= 2) {
    weight = "on_weight";
    reasons.push("corroborated_scoped_usage");
  } else {
    reasons.push("insufficient_recent_corroboration");
  }
  return {
    kind: "AtlasNameWeightObservation/v1" as const,
    identityRef: name.identityRef,
    labelRef: name.labelRef,
    scope: name.scope,
    asOf,
    maxAgeMs,
    weight,
    reasons,
    incubation: evaluateProposedWork(
      { kind: weight === "overweight" ? "challenge" : "observe" },
      incubationState,
    ),
    discovery:
      weight === "on_weight"
        ? evaluateProposedWork({ kind: "discover_invariant" }, incubationState)
        : null,
    supportingSourceCount: sources.size,
    evidenceRefs: [...new Set(relevant.map((o) => o.evidenceRef))].sort(),
    collisionLabelRefs: [...new Set(collisions)].sort(),
    // Input source provenance is caller-supplied; this is not an authority assessment.
    authorityGrant: "none" as const,
    witnessPersistence: "not_confirmed" as const,
  };
}
