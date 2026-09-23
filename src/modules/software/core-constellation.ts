// Software Hub — Core Constellation reconciliation.
//
// Derived, inspection-only projection. It owns no product or repository truth.
// It joins the existing Product Federation Registry to bounded observations of
// external repository embodiments and preserves every unmatched side as a
// typed absence instead of hiding it.

import { FEDERATION_REGISTRY } from "./federation";

export type ConstellationStanding =
  | "reconciled"
  | "repository_only"
  | "federation_only";

export interface RepositoryObservation {
  repositoryFullName: string;
  softwareId: string;
  defaultBranch: string;
  visibility: "private" | "public";
  observedAt: string;
  source: string;
}

export interface CoreStar {
  id: string;
  displayName: string;
  standing: ConstellationStanding;
  softwareId: string;
  repositoryFullName?: string;
  classification?: string;
  embodimentState?: string;
  edgeState?: string;
  releaseStatus?: string;
  truthOwner?: string;
  route?: string;
  evidence: string[];
  absences: string[];
}

/**
 * Direct GitHub observations from the authorised connector on 2026-09-19.
 * These are evidence inputs, not a replacement repository registry. A future
 * ingestion adapter may supply fresher observations to buildCoreConstellation.
 */
export const CORE_REPOSITORY_OBSERVATIONS: readonly RepositoryObservation[] = [
  ["hometradescompany-director/atlas", "atlas", "main", "private"],
  ["hometradescompany-director/homeflow", "homeflow", "main", "private"],
  ["hometradescompany-director/skills-foundry", "skills-foundry", "main", "private"],
  ["hometradescompany-director/diamond-security-suite", "diamond-security-suite", "main", "private"],
  ["hometradescompany-director/trade-hubs", "trade-hubs", "main", "private"],
  ["hometradescompany-director/property-hubs", "property-hubs", "main", "private"],
  // Media Forge is the root product; World Weaver is its first application surface.
  ["hometradescompany-director/media-forge", "world-weaver", "main", "private"],
  ["hometradescompany-director/Swarm-Home-Hub", "swarm-home-hub", "main", "public"],
].map(([repositoryFullName, softwareId, defaultBranch, visibility]) => ({
  repositoryFullName,
  softwareId,
  defaultBranch,
  visibility: visibility as "private" | "public",
  observedAt: "2026-09-19",
  source: "GitHub App repository listing",
}));

export function buildCoreConstellation(
  repositories: readonly RepositoryObservation[] = CORE_REPOSITORY_OBSERVATIONS,
): readonly CoreStar[] {
  const declarations = new Map(FEDERATION_REGISTRY.map((item) => [item.softwareId, item]));
  const observations = new Map(repositories.map((item) => [item.softwareId, item]));
  const identities = new Set([...declarations.keys(), ...observations.keys()]);

  return [...identities]
    .map((softwareId): CoreStar => {
      const declaration = declarations.get(softwareId);
      const repository = observations.get(softwareId);
      const standing: ConstellationStanding =
        declaration && repository
          ? "reconciled"
          : repository
            ? "repository_only"
            : "federation_only";

      return {
        id: `star.${softwareId}`,
        softwareId,
        displayName:
          declaration?.displayName ??
          repository?.repositoryFullName.split("/").at(-1) ??
          softwareId,
        standing,
        repositoryFullName: repository?.repositoryFullName,
        classification: declaration?.classification,
        embodimentState: declaration?.embodimentState,
        edgeState: declaration?.atlasMount.state,
        releaseStatus: declaration?.releaseStatus,
        truthOwner: declaration?.canonicalTruthOwner,
        route:
          declaration?.atlasMount.entry.kind === "known" &&
          declaration.atlasMount.entry.value.startsWith("/")
            ? declaration.atlasMount.entry.value.split(" ")[0]
            : undefined,
        evidence: [
          ...(repository
            ? [`${repository.source} · ${repository.observedAt} · ${repository.repositoryFullName}`]
            : []),
          ...(declaration
            ? declaration.atlasMount.evidence.map(
                (item) => `${item.kind}: ${item.source}`,
              )
            : []),
        ],
        absences: [
          ...(!repository
            ? ["repository embodiment: cannot-locate in current GitHub observation"]
            : []),
          ...(!declaration
            ? ["federation declaration: not-yet-declared"]
            : []),
          ...(declaration?.uncertainty ?? []),
        ],
      };
    })
    .sort((a, b) => {
      if (a.softwareId === "atlas") return -1;
      if (b.softwareId === "atlas") return 1;
      return a.displayName.localeCompare(b.displayName);
    });
}

export const CORE_CONSTELLATION = buildCoreConstellation();

export function coreConstellationSummary(stars: readonly CoreStar[] = CORE_CONSTELLATION) {
  return {
    total: stars.length,
    reconciled: stars.filter((star) => star.standing === "reconciled").length,
    repositoryOnly: stars.filter((star) => star.standing === "repository_only").length,
    federationOnly: stars.filter((star) => star.standing === "federation_only").length,
    unresolved: stars.filter((star) => star.standing !== "reconciled").length,
  };
}

export function findCoreStars(
  query: string,
  stars: readonly CoreStar[] = CORE_CONSTELLATION,
): readonly CoreStar[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return stars;
  return stars.filter((star) =>
    [
      star.softwareId,
      star.displayName,
      star.repositoryFullName,
      star.classification,
      star.truthOwner,
      star.standing,
    ].some((value) => value?.toLocaleLowerCase().includes(needle)),
  );
}
