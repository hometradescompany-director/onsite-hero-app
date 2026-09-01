// The architectural discriminator.
//
// Imported, not re-invented: mem/doctrine/four-layers.md already ratifies
// Reality / Policy / Projection / Implementation. This file adds only the
// mechanical guard that repository prominence can never establish Reality.

import type { ArchitecturalLayer, ArchitectureSubject, EvidenceRef } from "./types";

export const LAYER_QUESTIONS: Record<Exclude<ArchitecturalLayer, "unresolved">, string> = {
  reality:
    "Must the architecture be able to represent this regardless of observer, interface or current implementation?",
  policy: "Is this a rule governing access, trust, capability, authority, stewardship or consequence?",
  projection: "Is this a way of observing or organising underlying Reality and Policy?",
  implementation: "Is this a replaceable technical choice — route, module, folder, framework, deployment?",
};

/** Evidence sources that can never, alone, establish Reality standing. */
export const NON_ESTABLISHING_SOURCES = [
  "route topology",
  "repository layout",
  "folder structure",
  "module boundary",
  "deployment topology",
  "navigation prominence",
  "commercial usefulness",
  "diagram clarity",
] as const;

export function isNonEstablishing(evidence: EvidenceRef): boolean {
  const haystack = `${evidence.source} ${evidence.note}`.toLowerCase();
  return NON_ESTABLISHING_SOURCES.some((s) => haystack.includes(s));
}

/**
 * A subject may hold `reality` standing only if at least one piece of evidence
 * is something other than repository prominence. Otherwise it stays unresolved.
 */
export function realityClaimIsSupported(subject: ArchitectureSubject): boolean {
  if (subject.layer !== "reality") return true;
  return subject.evidence.some((e) => !isNonEstablishing(e));
}

/** Subjects whose declared layer is not defensible from their own evidence. */
export function unsupportedRealityClaims(subjects: readonly ArchitectureSubject[]): ArchitectureSubject[] {
  return subjects.filter((s) => !realityClaimIsSupported(s));
}

/**
 * Promotion gate. A subject becomes a Holon only with bounded identity evidence
 * and a settled-enough epistemic standing. Prominence is not a criterion.
 */
export function eligibleForHolonPromotion(subject: ArchitectureSubject): boolean {
  if (subject.currentClassification === "unresolved") return false;
  if (subject.standing === "unknown" || subject.standing === "contradicted") return false;
  if (subject.layer === "implementation") return false;
  return subject.evidence.some((e) => !isNonEstablishing(e));
}
