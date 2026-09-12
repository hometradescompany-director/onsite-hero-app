// Correction 4 — custody observations, recorded separately and never merged.
//
// Four distinct observations exist. They are NOT four views of one proven
// lineage: two come from the git repository, two come from the Lovable project
// API, and no transformation between the two surfaces has been observed. This
// module records each one with its own surface, instant and witness, and types
// the relationship between the surfaces as a GAP rather than asserting
// equivalence, ancestry or divergence.
//
// Pure and non-mutating. It advances no backup timestamp, syncs nothing and
// proves no custody.

export type ObservationSurface = "git_repository" | "lovable_project_api";

export type CustodyRelation =
  | "same_commit_identifier" // the two records carry an identical identifier
  | "unknown_gap" // no observed transformation relates them
  | "known_ancestor"; // ancestry directly observed in the same surface

export interface CustodyObservation {
  id: string;
  surface: ObservationSurface;
  /** Commit identifier exactly as observed. Never reformatted or shortened. */
  commit: string;
  label: string;
  observedAt: string;
  witness: string;
  standing: "current" | "historical";
  note: string;
}

export const CUSTODY_OBSERVATIONS: readonly CustodyObservation[] = [
  {
    id: "custody.repo.head.current",
    surface: "git_repository",
    commit: "f278c0a68c09bec13b7889e61ff7b7873d60e782",
    label: "Current repository HEAD",
    observedAt: "2026-09-12",
    witness: "git rev-parse HEAD in the working tree",
    standing: "current",
    note: "The head of the working tree at the start of this pass. Directly observed in the repository surface.",
  },
  {
    id: "custody.repo.head.prior",
    surface: "git_repository",
    commit: "e62818b5c355f453ba8123918499873b12da3ea0",
    label: "Prior repository HEAD (consolidation report source)",
    observedAt: "2026-09-11",
    witness: "git log of the working tree",
    standing: "historical",
    note: "The head the 2026-09-11 consolidation report was written against. An ancestor of the current head within the same surface.",
  },
  {
    id: "custody.lovable.commit.earlier",
    surface: "lovable_project_api",
    commit: "5590a94548b1e2e7c1bdd7982e892cf72e3db4cd",
    label: "Earlier Lovable-reported commit",
    observedAt: "2026-09-11",
    witness: "Connected Lovable project API",
    standing: "historical",
    note: "Reported by the Lovable API at that instant. It was treated as current then; it is history now.",
  },
  {
    id: "custody.lovable.commit.current",
    surface: "lovable_project_api",
    commit: "f278c0a68c09bec13b7889e61ff7b7873d60e782",
    label: "Current Lovable-reported commit",
    observedAt: "2026-09-12",
    witness: "Connected Lovable project API",
    standing: "current",
    note: "Reported by the Lovable API at that instant.",
  },
] as const;

export interface CustodyRelationRecord {
  from: string;
  to: string;
  relation: CustodyRelation;
  basis: string;
}

/**
 * Relations between observations. Only ancestry observed inside one surface is
 * asserted; anything spanning the two surfaces stays an `unknown_gap` until a
 * transformation is actually observed.
 */
export const CUSTODY_RELATIONS: readonly CustodyRelationRecord[] = [
  {
    from: "custody.repo.head.prior",
    to: "custody.repo.head.current",
    relation: "known_ancestor",
    basis: "Both observed in the git repository surface, with the ancestry visible in git log.",
  },
  {
    from: "custody.lovable.commit.earlier",
    to: "custody.lovable.commit.current",
    relation: "unknown_gap",
    basis:
      "Both reported by the Lovable API, but no commit graph is exposed by that surface, so ancestry between the two reports is not observed.",
  },
  {
    from: "custody.repo.head.current",
    to: "custody.lovable.commit.current",
    relation: "same_commit_identifier",
    basis:
      "The two surfaces report an identical identifier at the same instant. Identifier equality is recorded; it is not itself proof that the surfaces hold identical trees, and no tree comparison was performed.",
  },
  {
    from: "custody.lovable.commit.earlier",
    to: "custody.repo.head.prior",
    relation: "unknown_gap",
    basis:
      "No observed transformation relates the earlier Lovable report to any repository commit. The gap is typed, not closed by inference.",
  },
] as const;

export const CUSTODY_GAP_STATEMENT =
  "The relationship between the git repository surface and the Lovable project surface is a typed unknown gap. Matching identifiers are recorded as matching identifiers. Nothing here asserts that one surface is a backup of the other, that any content was transformed, transferred or verified, or that any custody obligation has been discharged." as const;

export const CUSTODY_NO_CLAIMS: readonly string[] = [
  "No backup timestamp is advanced by this record.",
  "No push, sync, mirror or fetch was performed.",
  "No tree hash comparison was performed between the surfaces.",
  "An unknown gap is never reported as divergence, and never as equivalence.",
  "Historical observations are preserved unedited; none is rewritten to match a later one.",
] as const;

export function observationsBySurface(surface: ObservationSurface): CustodyObservation[] {
  return CUSTODY_OBSERVATIONS.filter((o) => o.surface === surface);
}

export function currentObservations(): CustodyObservation[] {
  return CUSTODY_OBSERVATIONS.filter((o) => o.standing === "current");
}

/** Relations that remain an unproven gap. Enumerable, never silently resolved. */
export function unknownGaps(): CustodyRelationRecord[] {
  return CUSTODY_RELATIONS.filter((r) => r.relation === "unknown_gap");
}
