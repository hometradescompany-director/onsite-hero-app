// Software Constellation lens for Cosmos — pure projection, no new truth.
//
// Core Constellation already reconciles Product Federation identities with
// bounded repository observations. This adapter makes those same identities
// visible in the existing Atlas Map without creating a second registry,
// ownership model, runtime seam, or repository truth.
//
// Standing -> luminosity is deliberately narrow:
//   reconciled      bright  (declaration + repository observation)
//   repository_only lit     (repository observed, declaration absent)
//   federation_only dark    (declared, repository not observed)
//
// Luminosity in this lens is evidence standing, NOT runtime health.

import {
  CORE_CONSTELLATION,
  type CoreStar,
} from "@/modules/software/core-constellation";
import type {
  CosmosLuminosity,
  CosmosMap,
  CosmosNode,
} from "./types";

const STANDING_LIGHT: Record<CoreStar["standing"], CosmosLuminosity> = {
  reconciled: "bright",
  repository_only: "lit",
  federation_only: "dark",
};

function blurbFor(star: CoreStar): string {
  return [
    star.classification,
    star.standing.replace(/_/g, " "),
    star.edgeState ? `Atlas edge ${star.edgeState}` : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
}

function sourceFor(star: CoreStar): string {
  return [
    "Core Constellation",
    star.repositoryFullName
      ? `repository ${star.repositoryFullName}`
      : "repository embodiment cannot-locate",
    star.truthOwner
      ? `truth owner ${star.truthOwner}`
      : "truth owner not-yet-declared",
  ].join(" · ");
}

function bodyFor(star: CoreStar): CosmosNode {
  return {
    id: `star:${star.softwareId}`,
    kind: "star",
    label: star.displayName,
    blurb: blurbFor(star),
    source: sourceFor(star),
    luminosity: STANDING_LIGHT[star.standing],
    to: star.route ?? "/more/software/core",
    mass:
      star.standing === "reconciled"
        ? 1.2
        : star.standing === "repository_only"
          ? 1
          : 0.85,
    children: [],
  };
}

/**
 * A software-level lens over the existing Core Constellation.
 *
 * Invariants:
 * - every supplied CoreStar appears exactly once;
 * - no additional software identity is invented;
 * - no repository observation is upgraded into runtime authority;
 * - no cross-software relationship is drawn unless a canonical relationship
 *   source is added later.
 */
export function buildSoftwareConstellationCosmos(
  stars: readonly CoreStar[] = CORE_CONSTELLATION,
): CosmosMap {
  return {
    universe: {
      id: "universe:software-constellation",
      kind: "universe",
      label: "Software Constellation",
      blurb: "Federated software identities and repository embodiments",
      source: "Core Constellation · inspection-only projection",
      luminosity: "bright",
      mass: 2,
      children: stars.map(bodyFor),
    },
    // Core Constellation currently exposes identity reconciliation, not a
    // canonical inter-product relationship graph. Empty is more truthful
    // than drawing attractive but invented lines.
    constellations: [],
  };
}
