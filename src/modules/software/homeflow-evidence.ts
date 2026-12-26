// HomeFlow — canonical evidence projection. Derived, pure, non-mutating.
//
// Slice 4 of the 2026-09-11 consolidation pass. This module PROJECTS the
// evidence Atlas holds about HomeFlow's embodiments. It writes nothing, edits
// no registry row, and creates no repository or deployment. It records which
// facts were directly observed, which were merely declared, and which remain
// absent — and it preserves earlier failed searches as history rather than as
// current truth.

export type EvidenceStanding =
  | "observed" // directly witnessed through a connector at a stated instant
  | "declared" // asserted by a steward without independent observation
  | "absent"; // no evidence; typed, never guessed

export interface EvidenceFact {
  id: string;
  label: string;
  value: string | null;
  standing: EvidenceStanding;
  /** Who or what witnessed it, and how. Required for `observed`. */
  witness: string | null;
  /** ISO date of the observation or declaration. */
  at: string | null;
  note?: string;
}

/** An earlier search that found nothing. History, never current truth. */
export interface HistoricalSearch {
  at: string;
  scope: string;
  outcome: "no_adequate_match";
  supersededBy: string | null;
  note: string;
}

// ---------------------------------------------------------------------------
// Observations
// ---------------------------------------------------------------------------

/** Directly observed through the connected GitHub API on 2026-09-11. */
export const HOMEFLOW_GITHUB_OBSERVATION_SEPTEMBER = {
  observedAt: "2026-09-11",
  witness: "Connected GitHub API, direct observation",
  fullName: "hometradescompany-director/homeflow",
  repositoryId: 1362078936,
  visibility: "private",
  defaultBranch: "main",
  cloneUrl: "https://github.com/hometradescompany-director/homeflow.git",
  htmlUrl: "https://github.com/hometradescompany-director/homeflow",
  connectorPermissions: "read/write/admin visible to the connector",
} as const;

/** Same repository observation, re-confirmed by GitHub on 2026-12-06. */
export const HOMEFLOW_GITHUB_OBSERVATION = {
  ...HOMEFLOW_GITHUB_OBSERVATION_SEPTEMBER,
  observedAt: "2026-12-06",
  witness: "GitHub repository response supplied by Jarrod Cobb, 2026-12-06",
} as const;

/** Directly observed through the connected Lovable API on 2026-09-09. */
export const HOMEFLOW_LOVABLE_OBSERVATION = {
  observedAt: "2026-09-09",
  witness: "OpenAI Atlas Continuity via connected Lovable API, direct observation",
  identity: "Home Flow AI",
  projectId: "bf557339-512f-4d4a-bd60-035578465ed6",
  sourceUrl: "https://lovable.dev/projects/bf557339-512f-4d4a-bd60-035578465ed6",
  previewUrl: "https://id-preview--bf557339-512f-4d4a-bd60-035578465ed6.lovable.app",
  version: "280aaee9ccbb7794b9cad7fe7b70f4b0e00b2093",
  projectStatus: "ready/completed",
  published: false,
  lastEditedAt: "2026-08-28T16:13:36.956Z",
} as const;

/** Provider response supplied by Jarrod; not an independent runtime probe. */
export const HOMEFLOW_PUBLICATION_OBSERVATION = {
  observedAt: "2026-12-06",
  witness: "Lovable get_project response supplied by Jarrod Cobb, 2026-12-06",
  projectId: HOMEFLOW_LOVABLE_OBSERVATION.projectId,
  published: true,
  publishAudience: "public",
  projectStatus: "ready",
  editorHead: "43be1b9d22c87e9442925352340764260b17f7f1",
} as const;

/** Release-specific independent observations supplied by Jarrod; not agent probes.
 * Owns dated Atlas evidence only; relates the existing product/project and public
 * publication. Emits no events, changes no authority and owns no HomeFlow data.
 */
export const HOMEFLOW_RELEASE_WITNESS = {
  observedAt: "2026-12-13T03:52:06Z",
  witness: "Independent Windows NewBook_11 GET and connected Lovable observations supplied by Jarrod Cobb, 2026-12-13; historical Lovable publish-settings investigation dated 2026-12-06",
  projectId: HOMEFLOW_LOVABLE_OBSERVATION.projectId,
  publishedUrl: "https://habitat-hacks.lovable.app/",
  publishedAt: "2026-09-15T23:57:42Z",
  publishedSourceVersion: "63649da28e2900e454e43c5df2f01fc98ff2b4b9",
  servedCommitSha: "63649da28e2900e454e43c5df2f01fc98ff2b4b9",
  status: 200,
  pageTitle: "Hometradesco - Designing homes that finally feel right",
  responseDate: "Sun 13 Dec 2026 03:52:06 GMT",
  deploymentId: "psr2.80a4afe5-0072-4711-b1c6-9c1101f47cfb.1797738724.tWcbtDHbwZqwmM_FU4ZyYaQkX4_DuC7YufMEKyN_WcM",
  published: true,
  publishAudience: "public",
  editorHead: "43be1b9d22c87e9442925352340764260b17f7f1",
} as const;

/**
 * A Lovable project URL is a source/editor surface. It is not a Git remote and
 * can never satisfy the repository-remote requirement, no matter how reachable
 * it is. Separate facts, separate fields, separate standing.
 */
export const LOVABLE_URL_IS_NOT_A_GIT_REMOTE =
  "A Lovable project URL identifies an editor/source surface. It cannot be cloned, fetched or pushed, so it can never satisfy repo.homeflow's Git remote requirement. The Git remote fact and the Lovable source fact are recorded separately." as const;

export function satisfiesGitRemote(url: string): boolean {
  if (/^https?:\/\/(www\.)?lovable\.dev\//i.test(url)) return false;
  if (/\.lovable\.app(\/|$)/i.test(url)) return false;
  return /^https?:\/\/\S+\/\S+/.test(url);
}

/** Preserved history. These searches happened and found nothing at the time. */
export const HISTORICAL_SEARCHES: readonly HistoricalSearch[] = [
  {
    at: "2026-09-09",
    scope: "Connected GitHub account and hometradescompany-director, scoped name search",
    outcome: "no_adequate_match",
    supersededBy: "2026-09-11 direct observation of hometradescompany-director/homeflow",
    note: "The repository is private; the earlier scoped search did not surface it. A failed search was never evidence of absence, and is retained only as a historical observation.",
  },
] as const;

// ---------------------------------------------------------------------------
// The projection
// ---------------------------------------------------------------------------

export interface HomeFlowEvidenceProjection {
  subjectIds: { product: string; repository: string };
  repositoryIdentity: EvidenceFact;
  gitRemote: EvidenceFact;
  defaultBranch: EvidenceFact;
  lovableSource: EvidenceFact;
  deployment: EvidenceFact;
  productionDeployment: EvidenceFact;
  workspaceHead: EvidenceFact;
  productionVersion: EvidenceFact;
  runtimeHealth: EvidenceFact;
  historicalSearches: readonly HistoricalSearch[];
  gitRemoteRule: string;
  boundary: {
    standalone: string;
    embedded: string;
    atlasOwns: string[];
    homeflowOwns: string[];
    crossesBoundary: string[];
  };
  /** Facts that remain absent. Typed, enumerable, never silently filled. */
  absences: EvidenceFact[];
  noClaims: readonly string[];
}

const gh = HOMEFLOW_GITHUB_OBSERVATION;
const lv = HOMEFLOW_LOVABLE_OBSERVATION;

export function homeflowEvidence(): HomeFlowEvidenceProjection {
  const repositoryIdentity: EvidenceFact = {
    id: "homeflow.repository.identity",
    label: "Repository identity",
    value: `${gh.fullName} (id ${gh.repositoryId}, ${gh.visibility})`,
    standing: "observed",
    witness: gh.witness,
    at: gh.observedAt,
  };

  const gitRemote: EvidenceFact = {
    id: "homeflow.repository.remote",
    label: "GitHub remote",
    value: gh.cloneUrl,
    standing: "observed",
    witness: gh.witness,
    at: gh.observedAt,
    note: "Observation only. Atlas has not cloned, mirrored, mutated or synced this repository.",
  };

  const defaultBranch: EvidenceFact = {
    id: "homeflow.repository.defaultBranch",
    label: "Default branch",
    value: gh.defaultBranch,
    standing: "observed",
    witness: gh.witness,
    at: gh.observedAt,
  };

  const lovableSource: EvidenceFact = {
    id: "homeflow.source.lovable",
    label: "Lovable project / source surface",
    value: lv.sourceUrl,
    standing: "observed",
    witness: lv.witness,
    at: lv.observedAt,
    note: LOVABLE_URL_IS_NOT_A_GIT_REMOTE,
  };

  const deployment: EvidenceFact = {
    id: "homeflow.deployment.preview",
    label: "Deployment embodiment (preview)",
    value: `${lv.previewUrl} @ ${lv.version}`,
    standing: "observed",
    witness: lv.witness,
    at: lv.observedAt,
    note: "Historical September snapshot: observed unpublished (is_published: false). A reachable preview is not a production deployment.",
  };

  const publication = HOMEFLOW_PUBLICATION_OBSERVATION;
  const productionDeployment: EvidenceFact = {
    id: "homeflow.deployment.production",
    label: "Provider-attested public publication",
    value: "is_published=true; publish_audience=public",
    standing: "observed",
    witness: publication.witness,
    at: publication.observedAt,
    note: "Lovable attests public publication. project.status=ready describes the workspace, not runtime health or the deployed release version.",
  };
  const workspaceHead: EvidenceFact = {
    id: "homeflow.source.editorHead",
    label: "Workspace/editor head",
    value: publication.editorHead,
    standing: "observed",
    witness: publication.witness,
    at: publication.observedAt,
    note: "latest_commit_sha is the editor head, not a release-specific production witness.",
  };
  const productionVersion: EvidenceFact = {
    id: "homeflow.deployment.productionVersion",
    label: "Production release version",
    value: HOMEFLOW_RELEASE_WITNESS.publishedSourceVersion,
    standing: "observed",
    witness: HOMEFLOW_RELEASE_WITNESS.witness,
    at: HOMEFLOW_RELEASE_WITNESS.observedAt,
    note: `Served HTML data-commit-sha matches the historical Lovable published source version at ${HOMEFLOW_RELEASE_WITNESS.publishedUrl} (published_at ${HOMEFLOW_RELEASE_WITNESS.publishedAt}). The editor head is separate; x-deployment-id may rotate and alone does not attest a source commit. This dated witness is not runtime-health evidence.`,
  };
  const runtimeHealth: EvidenceFact = {
    id: "homeflow.deployment.runtimeHealth",
    label: "Runtime health",
    value: null,
    standing: "absent",
    witness: null,
    at: null,
    note: "Runtime health remains unknown; a single HTTP 200 release witness, public publication and workspace readiness do not establish runtime health.",
  };

  return {
    subjectIds: { product: "product.homeflow", repository: "repo.homeflow" },
    repositoryIdentity,
    gitRemote,
    defaultBranch,
    lovableSource,
    deployment,
    productionDeployment,
    workspaceHead,
    productionVersion,
    runtimeHealth,
    historicalSearches: HISTORICAL_SEARCHES,
    gitRemoteRule: LOVABLE_URL_IS_NOT_A_GIT_REMOTE,
    boundary: {
      standalone:
        "HomeFlow is a sovereign product: its own repository (observed), its own Lovable project, its own release and domain model. Standalone depth is preserved, not absorbed.",
      embedded:
        "HomeFlow also has a bounded nested presence inside Atlas: a federation declaration, pseudonymous identity mapping and an event/evidence ingress. The nested presence is a door, not a copy.",
      atlasOwns: [
        "The federation declaration for product.homeflow",
        "Pseudonymous cross-boundary identity mappings",
        "Attributable event and evidence handoff records",
        "homeflow-boundary/v1 and product-federation/v0 contracts",
      ],
      homeflowOwns: [
        "Product and domain truth",
        "Its GitHub repository and branch state",
        "Its deployments and release lifecycle",
        "Its own customer-facing data",
      ],
      crossesBoundary: [
        "Events emitted to /api/public/v1/integrations/homeflow/events",
        "Evidence references, pseudonymous only",
        "Contract versions consumed from Atlas",
      ],
    },
    absences: [productionVersion, runtimeHealth].filter((fact) => fact.standing === "absent"),
    noClaims: [
      "No repository was created, cloned, mirrored, mutated or synced.",
      "Atlas did not publish or create a deployment.",
      "Repository identity and default branch are observed. Production version has a dated release-specific witness; runtime health, synchronization and gateway activation require separate evidence.",
      "Connector-visible admin permission is not an exercise of authority.",
    ],
  };
}

/** Facts that are directly observed, in projection order. */
export function observedFacts(): EvidenceFact[] {
  const p = homeflowEvidence();
  return [p.repositoryIdentity, p.gitRemote, p.defaultBranch, p.lovableSource, p.deployment, p.productionDeployment, p.workspaceHead, p.productionVersion].filter(
    (f) => f.standing === "observed",
  );
}

/** Every observed fact must name a witness and an instant. */
export function unwitnessedObservations(): EvidenceFact[] {
  return observedFacts().filter((f) => !f.witness || !f.at || !f.value);
}
