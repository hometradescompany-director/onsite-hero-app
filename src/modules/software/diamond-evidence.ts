// Diamond — canonical evidence projection. Derived, pure, non-mutating.
//
// Correction 2 of the 2026-09-12 truthfulness pass. The extraction-readiness map
// previously recorded Diamond's repository evidence as an unknown typed absence
// and said "no repository yet". That is now stale: the standalone repository was
// directly observed. This module records the current observation, preserves the
// earlier absence records as history, and keeps every OTHER embodiment
// (Lovable project, deployment, database, auth) a typed absence, because a
// repository is not a deployment and existence is not permission.

import type { EvidenceFact, HistoricalSearch } from "./homeflow-evidence";

/** Directly observed through the connected GitHub API on 2026-09-11, revalidated 2026-09-12. */
export const DIAMOND_GITHUB_OBSERVATION = {
  observedAt: "2026-09-11",
  revalidatedAt: "2026-09-12",
  witness: "Connected GitHub API, direct observation",
  fullName: "hometradescompany-director/diamond-security-suite",
  repositoryId: 1364813057,
  visibility: "private",
  defaultBranch: "main",
  cloneUrl: "https://github.com/hometradescompany-director/diamond-security-suite.git",
  htmlUrl: "https://github.com/hometradescompany-director/diamond-security-suite",
  codeSearchIndexed: true,
} as const;

/**
 * Preserved history. Each of these records was true of what was known at the
 * time. None of them governs current repository existence any longer, and none
 * of them may be deleted or rewritten.
 */
export const DIAMOND_HISTORICAL_ABSENCES: readonly HistoricalSearch[] = [
  {
    at: "2026-09-10",
    scope: "Atlas extraction-readiness assessment — Diamond repository evidence",
    outcome: "no_adequate_match",
    supersededBy: "2026-09-11 direct observation of hometradescompany-director/diamond-security-suite",
    note: "Recorded as 'no repository and no Lovable project' and as a typed UNKNOWN. It was an honest absence at the time, superseded by direct observation — not an error to erase.",
  },
  {
    at: "2026-09-10",
    scope: "Registry declaration for the planned diamond-security-suite project",
    outcome: "no_adequate_match",
    supersededBy: "2026-09-11 direct observation of the GitHub repository",
    note: "The project was declared as planned with typed absences and no authority. The repository now exists; the declaration's other absences still stand.",
  },
] as const;

export interface DiamondEvidenceProjection {
  /** Diamond as historically embodied inside Atlas. */
  boundedInterfaceInAtlas: EvidenceFact;
  /** Diamond as a standalone repository. */
  standaloneRepository: EvidenceFact;
  repositoryIdentity: EvidenceFact;
  defaultBranch: EvidenceFact;
  sourceLineage: EvidenceFact;
  lovableProject: EvidenceFact;
  deployment: EvidenceFact;
  databaseOwnership: EvidenceFact;
  authOwnership: EvidenceFact;
  currentRuntimeBoundary: EvidenceFact;
  deferredSuccessor: EvidenceFact;
  historicalAbsences: readonly HistoricalSearch[];
  /** What the repository's existence explicitly does NOT do. */
  repositoryGrantsNothing: readonly string[];
  absences: EvidenceFact[];
  noClaims: readonly string[];
}

const gh = DIAMOND_GITHUB_OBSERVATION;
const observed = { standing: "observed", witness: gh.witness, at: gh.revalidatedAt } as const;

export function diamondEvidence(): DiamondEvidenceProjection {
  const boundedInterfaceInAtlas: EvidenceFact = {
    id: "diamond.embodiment.atlas-bounded",
    label: "Bounded Diamond interface, embodied in Atlas",
    value: "src/modules/diamond — established bounded defensive security console, governed by RC-DIAMOND-001",
    standing: "declared",
    witness: "Atlas receipt RC-DIAMOND-001 / seed.diamond-bounded-interface",
    at: "2026-09-10",
    note: "This embodiment has not moved. The repository's existence does not empty it, extract it, or transfer its truth ownership.",
  };

  const standaloneRepository: EvidenceFact = {
    id: "diamond.embodiment.standalone-repository",
    label: "Standalone Diamond Security Suite repository",
    value: `${gh.fullName} (id ${gh.repositoryId}, ${gh.visibility}, default branch ${gh.defaultBranch})`,
    ...observed,
    note: "A separate embodiment from the Atlas-side bounded interface. Two embodiments, one software identity; neither is a second truth.",
  };

  const repositoryIdentity: EvidenceFact = {
    id: "diamond.repository.remote",
    label: "GitHub remote",
    value: gh.cloneUrl,
    ...observed,
    note: `First observed ${gh.observedAt}, revalidated ${gh.revalidatedAt}. Code search indexed: ${gh.codeSearchIndexed}. Observation only — Atlas has not cloned, pushed, mirrored or mutated it.`,
  };

  const defaultBranch: EvidenceFact = {
    id: "diamond.repository.defaultBranch",
    label: "Default branch",
    value: gh.defaultBranch,
    ...observed,
  };

  const sourceLineage: EvidenceFact = {
    id: "diamond.lineage",
    label: "Source / import lineage",
    value:
      "Declared intent: the suite takes the existing Atlas-side bounded Diamond code as its starting point and hardens from there.",
    standing: "declared",
    witness: "Steward statement, 2026-09-10",
    at: "2026-09-10",
    note: "Whether any Atlas code has actually been copied into the repository is unobserved. Atlas has not inspected the repository's contents.",
  };

  const lovableProject: EvidenceFact = {
    id: "diamond.source.lovable",
    label: "Lovable project embodiment",
    value: null,
    standing: "absent",
    witness: null,
    at: null,
    note: "No Lovable project for the suite has been observed. A GitHub repository does not imply a Lovable project.",
  };

  const deployment: EvidenceFact = {
    id: "diamond.deployment",
    label: "Independent deployment",
    value: null,
    standing: "absent",
    witness: null,
    at: null,
    note: "No deployment observed or declared. A repository is source custody, never a running system.",
  };

  const databaseOwnership: EvidenceFact = {
    id: "diamond.database",
    label: "Database ownership",
    value: "Atlas backend today; no independent Diamond store observed.",
    standing: "declared",
    witness: "Atlas extraction-readiness assessment",
    at: "2026-09-12",
    note: "An independent database for the suite is a typed absence.",
  };

  const authOwnership: EvidenceFact = {
    id: "diamond.auth",
    label: "Auth ownership",
    value: "Atlas. No independent auth surface observed for the suite.",
    standing: "declared",
    witness: "Atlas extraction-readiness assessment",
    at: "2026-09-12",
  };

  const currentRuntimeBoundary: EvidenceFact = {
    id: "diamond.runtime-boundary",
    label: "Current runtime boundary",
    value:
      "Bounded defensive scope only: no authenticated testing, no third-party targets, no tier above the permitted ceiling, no autonomous scheduling.",
    standing: "declared",
    witness: "RC-DIAMOND-001 ceilings and the deferred-seed guard",
    at: "2026-09-10",
    note: "Unchanged by the repository observation.",
  };

  const deferredSuccessor: EvidenceFact = {
    id: "diamond.successor.deferred",
    label: "Deferred successor standing",
    value: "seed.diamond-runtime-expansion — deferred, no_runtime, fail-closed.",
    standing: "declared",
    witness: "Deferred-seed register; readiness receipt RC-DIAMOND-002 (assessment, not permission)",
    at: "2026-09-10",
    note: "The repository's existence does not promote it and creates no transition receipt.",
  };

  return {
    boundedInterfaceInAtlas,
    standaloneRepository,
    repositoryIdentity,
    defaultBranch,
    sourceLineage,
    lovableProject,
    deployment,
    databaseOwnership,
    authOwnership,
    currentRuntimeBoundary,
    deferredSuccessor,
    historicalAbsences: DIAMOND_HISTORICAL_ABSENCES,
    repositoryGrantsNothing: [
      "Does not promote seed.diamond-runtime-expansion.",
      "Grants no runtime authority.",
      "Authorises no autonomous scheduling.",
      "Authorises no third-party targets.",
      "Does not raise the defensive-operation ceiling.",
      "Transfers no Threshold Guardian truth ownership.",
      "Implies no deployment.",
      "Implies no production readiness.",
    ],
    absences: [lovableProject, deployment],
    noClaims: [
      "Atlas created nothing on GitHub and mutated nothing; the repository was observed, not made.",
      "No extraction occurred; the bounded interface remains embodied in Atlas.",
      "Repository contents were not inspected, so the lineage claim stays declared, not observed.",
      "Readiness remains an assessment, never a permission.",
    ],
  };
}

/** Every observed Diamond fact must name a witness and an instant. */
export function diamondUnwitnessedObservations(): EvidenceFact[] {
  const p = diamondEvidence();
  return [p.standaloneRepository, p.repositoryIdentity, p.defaultBranch].filter(
    (f) => f.standing === "observed" && (!f.witness || !f.at || !f.value),
  );
}
