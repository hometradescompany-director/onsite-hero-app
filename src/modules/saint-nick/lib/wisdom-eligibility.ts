// Saint Nick Protocol — wisdom eligibility validation. Pure functions only.
//
// Owns: the seam that decides whether an ACCEPTED wisdom package may board the
//       sleigh at all. Every refusal is typed, facet-scoped and reason-bearing.
// Knows: the wisdom facet shape and the external source registry.
// Emits: nothing.
//
// A package that reaches "accepted" with no provenance is not accepted
// knowledge — it is an unsupported assertion wearing the label. It is refused
// here rather than caught downstream, so no caller can route it.

import type { EpistemicStanding, WisdomFacet, WisdomPackage } from "./wisdom";
import { isUnmountedSourceRef } from "./source-registry";

export type EligibilityRefusalCode =
  | "stage_not_accepted"
  | "eligibility_missing"
  | "eligibility_unknown"
  | "eligibility_contradictory"
  | "eligibility_provenance_lost"
  | "no_facets"
  | "missing_source_refs"
  | "contradiction_exceeds_standing"
  | "irreconcilable_source_refs"
  | "source_not_mounted";

/**
 * The stage vocabulary Saint Nick recognises. Anything outside it is not
 * interpreted charitably — it is refused as unknown eligibility.
 */
const KNOWN_STAGES = new Set([
  "discovery",
  "candidate",
  "tested",
  "accepted",
  "saint_nick_eligible",
  "packaged",
  "distributed",
  "reconciled",
]);


export interface EligibilityRefusal {
  code: EligibilityRefusalCode;
  /** Facet the refusal is scoped to, when it is facet-scoped. */
  facet?: string;
  reason: string;
}

export interface EligibilityVerdict {
  eligible: boolean;
  refusals: EligibilityRefusal[];
  /** One-line summary suitable for a caller that expects a single string. */
  summary: string | null;
}

/** Standings that assert settled truth and therefore tolerate no open conflict. */
const SETTLED_STANDINGS: ReadonlySet<EpistemicStanding> = new Set<EpistemicStanding>([
  "fact",
  "verified_wrongdoing",
]);

function facetRefusals(facet: WisdomFacet): EligibilityRefusal[] {
  const refusals: EligibilityRefusal[] = [];

  if (facet.sources.length === 0) {
    refusals.push({
      code: "missing_source_refs",
      facet: facet.facet,
      reason: `Facet "${facet.facet}" carries no source refs. Accepted knowledge must name where it came from; it cannot be routed.`,
    });
  }

  for (const source of facet.sources) {
    if (isUnmountedSourceRef(source)) {
      refusals.push({
        code: "source_not_mounted",
        facet: facet.facet,
        reason: `Facet "${facet.facet}" rests on source "${source.id}", which is registered as recovered_external_not_mounted. A source whose payload is not mounted cannot become accepted evidence, and cannot generate a gift.`,
      });
    }
  }

  const seen = new Map<string, string>();
  for (const source of facet.sources) {
    const previous = seen.get(source.id);
    if (previous && previous !== source.observedAt) {
      refusals.push({
        code: "irreconcilable_source_refs",
        facet: facet.facet,
        reason: `Facet "${facet.facet}" cites source "${source.id}" at two different observation times (${previous} and ${source.observedAt}). The conflict is unresolved, so the facet is held rather than routed.`,
      });
    }
    seen.set(source.id, source.observedAt);
  }

  if (facet.contradictions.length > 0 && SETTLED_STANDINGS.has(facet.standing)) {
    refusals.push({
      code: "contradiction_exceeds_standing",
      facet: facet.facet,
      reason: `Facet "${facet.facet}" declares standing "${facet.standing}" while carrying ${facet.contradictions.length} unresolved contradiction(s). The declared standing cannot hold the conflict; it is refused rather than silently routed as accepted.`,
    });
  }

  return refusals;
}

/**
 * Decide whether a wisdom package may be distributed at all.
 *
 * Refusal is total, never partial: a package whose provenance does not hold is
 * not split into a "good part" and quietly delivered.
 */
export function validateWisdomEligibility(pkg: WisdomPackage): EligibilityVerdict {
  const refusals: EligibilityRefusal[] = [];

  const stage = pkg.stage as string | undefined;

  if (stage === undefined || stage === null || stage === "") {
    refusals.push({
      code: "eligibility_missing",
      reason: `Package "${pkg.id}" declares no eligibility stage at all. Absent eligibility is not permission; nothing boards.`,
    });
  } else if (!KNOWN_STAGES.has(stage)) {
    refusals.push({
      code: "eligibility_unknown",
      reason: `Package "${pkg.id}" declares stage "${stage}", which is outside the recognised promotion vocabulary. Unknown eligibility fails closed and is never read as accepted.`,
    });
  } else if (stage !== "accepted") {
    refusals.push({
      code: "stage_not_accepted",
      reason: `Package "${pkg.id}" is at stage "${stage}". Only accepted developments board the sleigh; candidate knowledge stays in incubation.`,
    });
  }

  const declaration = pkg.eligibility;
  if (declaration) {
    if (declaration.declaredStage !== stage) {
      refusals.push({
        code: "eligibility_contradictory",
        reason: `Package "${pkg.id}" declares stage "${stage}" while its acceptance record (by ${declaration.declaredBy}, ${declaration.declaredAt}) says "${declaration.declaredStage}". Contradictory eligibility is refused rather than resolved in favour of the more permissive reading.`,
      });
    }
    if (declaration.acceptanceProvenance && declaration.acceptanceProvenance.length === 0) {
      refusals.push({
        code: "eligibility_provenance_lost",
        reason: `Package "${pkg.id}" carries an acceptance record whose provenance is lost. An acceptance that cannot be traced to its decision cannot authorise a distribution.`,
      });
    }
  }



  if (pkg.facets.length === 0) {
    refusals.push({
      code: "no_facets",
      reason: `Package "${pkg.id}" declares no facets. There is nothing to route.`,
    });
  }

  for (const facet of pkg.facets) refusals.push(...facetRefusals(facet));

  return {
    eligible: refusals.length === 0,
    refusals,
    summary: refusals.length === 0 ? null : refusals.map((r) => r.reason).join(" "),
  };
}
