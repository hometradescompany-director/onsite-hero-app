// Software Hub — declared software ecosystem.
//
// Data only. Nothing here creates a table, grants a permission or emits a
// real event. Values that are not actually known are typed as unknown rather
// than guessed. Anything not observable from this repository is flagged
// `mocked: true` or given `confidence: "mocked"`.

import { HOMEFLOW_GITHUB_OBSERVATION } from "./homeflow-evidence";
import { ONTOLOGY_ACTORS, ONTOLOGY_INVARIANTS, ONTOLOGY_RELATIONS } from "./identity-ontology";
import {
  k,
  u,
  type AgentRecord,
  type ChangeRecord,
  type ConstraintRecord,
  type DependencyRecord,
  type DeploymentRecord,
  type EnvironmentRecord,
  type LifecycleModel,
  type OpenQuestion,
  type PressureProbe,
  type Product,
  type ProvenanceRef,
  type Repository,
  type SoftwareDecision,
  type SoftwareEvent,
  type SoftwareNode,
  type SoftwareObservation,
  type SoftwareRelation,
  type ThresholdRecord,
} from "./types";

const repoSource = (path: string): ProvenanceRef => ({
  source: path,
  confidence: "declared",
});

const observed = (path: string): ProvenanceRef => ({ source: path, confidence: "observed" });
const mockedFrom = (note: string): ProvenanceRef => ({ source: note, confidence: "mocked" });

const homeflowRepositorySource: ProvenanceRef = {
  source: HOMEFLOW_GITHUB_OBSERVATION.witness,
  confidence: "observed",
  at: HOMEFLOW_GITHUB_OBSERVATION.observedAt,
};

// ── Repositories ─────────────────────────────────────────────────────────

export const REPOSITORIES: Repository[] = [
  {
    id: "repo.atlas",
    kind: "repository",
    name: "Endless-Technologies/Atlas",
    domain: "atlas",
    productId: "product.atlas",
    lifecycle: "operating",
    purpose: k(
      "Constitutional orchestration layer: identity, navigation, permissions, events, evidence, interoperability.",
      repoSource("README.md"),
    ),
    provider: k("GitHub", repoSource("project settings")),
    url: k("https://github.com/Endless-Technologies/Atlas", repoSource("stated by steward")),
    languages: k(["TypeScript", "SQL", "CSS"], observed("package.json, supabase/migrations")),
    frameworks: k(["TanStack Start", "React 19", "Tailwind v4", "Vitest"], observed("package.json")),
    defaultBranch: k("main", observed("sync settings")),
    currentBranch: k("main", observed("sync settings")),
    latestCommit: u("cannot-locate", "Which commit is HEAD on the GitHub remote right now?"),
    openPullRequests: u("cannot-locate", "Are frozen PRs 8 and 9 on Atlas or on onsite-hero-app?"),
    openIssues: u("cannot-locate"),
    deploymentStatus: k("Preview live; production not published", observed("project URLs")),
    documentationStatus: k("Doctrine under mem/, architecture under src/modules", observed("mem/index.md")),
    testStatus: k("2067 tests passing at Release 1", observed("release gate run")),
    dependencyHealth: k("Pinned after security pass; audit clean at Release 1", observed("dependency pass")),
    responsibleParty: k("Endless Technologies (steward: Jarrod Cobb)", repoSource("org settings")),
    connectedAgentIds: ["agent.alice", "agent.steward", "agent.lovable"],
    lastMeaningfulChange: k("Holonarchy homepage + doctrine compilation", observed("mem/doctrine/compilation-release-1.md")),
    health: {
      availability: "strong",
      correctness: "strong",
      tests: "strong",
      "dependency-integrity": "fair",
      maintainability: "fair",
      security: "fair",
      documentation: "strong",
      deployment: "fair",
      "provenance-confidence": "fair",
      "unresolved-observations": "strained",
      "constraint-pressure": "strained",
    },
    usableStateSpace: {
      capacity: "Large module surface: 60+ modules, 80+ routes, full registry spine.",
      consumedBy: [
        "Deferred-seed boundary (Saint Nick, Diamond, Skill Garden, extra hubs)",
        "Release-gate test floor",
        "Atlas↔HomeFlow contract stability",
      ],
      practicalFreedom: "workable",
      evidence: [
        "Most new work must extend an existing registry rather than add one.",
        "Sync to HomeFlow is deliberately disabled, narrowing runtime experiments.",
      ],
    },
  },
  {
    id: "repo.onsite-hero",
    kind: "repository",
    name: "Endless-Technologies/onsite-hero-app",
    domain: "atlas",
    productId: "product.atlas",
    lifecycle: "operating",
    // Attribution corrected 2026-08-28. The slug is the historical Atlas/HTC
    // project name for THIS repository, not the Home Flow AI product repo.
    // The superseded claim is preserved in obs.repo-ambiguity below.
    purpose: k(
      "Historical Atlas/HTC project slug for this repository. Retained as lineage; not a HomeFlow product repository.",
      observed("this repository: Lovable project slug onsite-hero-app, Atlas route tree and migrations"),
    ),
    provider: k("GitHub", observed("Lovable sync settings screenshot")),
    url: k("https://github.com/Endless-Technologies/onsite-hero-app", observed("sync settings screenshot")),
    languages: u("cannot-locate"),
    frameworks: u("cannot-locate"),
    defaultBranch: k("main", observed("sync settings screenshot")),
    currentBranch: k("main", observed("sync settings screenshot")),
    latestCommit: u("cannot-locate"),
    openPullRequests: u("cannot-locate", "Frozen PRs 8 and 9 — which repository holds them?"),
    openIssues: u("cannot-locate"),
    deploymentStatus: u("status-unknown"),
    documentationStatus: u("cannot-locate"),
    testStatus: u("cannot-locate"),
    dependencyHealth: u("cannot-locate"),
    responsibleParty: k("Endless Technologies", observed("org settings screenshot")),
    connectedAgentIds: ["agent.copilot"],
    lastMeaningfulChange: u("cannot-locate"),
    health: {
      "provenance-confidence": "strained",
      availability: "unknown",
      tests: "unknown",
      documentation: "unknown",
    },
  },
  {
    id: "repo.homeflow",
    kind: "repository",
    name: "HomeFlow (product layer)",
    domain: "homeflow",
    productId: "product.homeflow",
    lifecycle: "operating",
    purpose: k(
      "Residential construction and maintenance product surface. Calls Atlas through documented contracts; never merged into Atlas.",
      repoSource("mem/features/atlas-homeflow-integration.md"),
    ),
    provider: k("GitHub", homeflowRepositorySource),
    url: k(HOMEFLOW_GITHUB_OBSERVATION.htmlUrl, homeflowRepositorySource),
    languages: u("cannot-locate"),
    frameworks: u("cannot-locate"),
    defaultBranch: k(HOMEFLOW_GITHUB_OBSERVATION.defaultBranch, homeflowRepositorySource),
    currentBranch: u("cannot-locate"),
    latestCommit: u("cannot-locate"),
    openPullRequests: u("cannot-locate"),
    openIssues: u("cannot-locate"),
    deploymentStatus: u("status-unknown"),
    documentationStatus: k("Phase 2B report received", observed("Phase 2C verification")),
    testStatus: u("cannot-locate"),
    dependencyHealth: u("cannot-locate"),
    responsibleParty: k("Endless Technologies", repoSource("scope note")),
    connectedAgentIds: [],
    lastMeaningfulChange: k("Phase 2B gateway client completed", observed("Phase 2C verification")),
    health: {
      "provenance-confidence": "fair",
      deployment: "unknown",
      "dependency-integrity": "unknown",
    },
  },
];

// ── Products ─────────────────────────────────────────────────────────────

export const PRODUCTS: Product[] = [
  {
    id: "product.atlas",
    kind: "product",
    name: "Atlas",
    domain: "atlas",
    lifecycle: "released",
    purpose: k(
      "The living form of the holonarchy: identity, events, relationships, evidence and stewardship as one navigable substrate.",
      repoSource("src/routes/index.tsx"),
    ),
    repositoryIds: ["repo.atlas", "repo.onsite-hero"],
    moduleIds: ["module.registry", "module.gateway", "module.auditability", "module.cosmos", "module.software", "module.diamond"],
    interfaces: ["atlas-entity/v1", "atlas-event/v1", "atlas-knowledge/v1", "MCP server", "/api/public/v1/*"],
    environments: ["env.preview", "env.production"],
    responsibleParty: k("Endless Technologies", repoSource("org settings")),
    risks: [
      "Deferred seeds accumulating faster than they are retired",
      "Gateway token absent, so contracts remain unexercised end to end",
    ],
    openQuestionIds: ["q.repo-substrate", "q.place"],
    health: {
      correctness: "strong",
      tests: "strong",
      documentation: "strong",
      deployment: "fair",
      "constraint-pressure": "strained",
    },
    usableStateSpace: {
      capacity: "Full constitutional substrate with ratified C16–C19 doctrine.",
      consumedBy: ["Scope boundary against product-layer work", "Release-1 freeze"],
      practicalFreedom: "workable",
      evidence: ["New domains must be projections, not sixth spine layers."],
    },
  },
  {
    id: "product.homeflow",
    kind: "product",
    name: "HomeFlow",
    domain: "homeflow",
    lifecycle: "operating",
    purpose: k(
      "Product-layer construction and maintenance operations. Consumes Atlas services; separate repository, separate lifecycle.",
      repoSource("mem/features/deferred-atlas-scope.md"),
    ),
    repositoryIds: ["repo.homeflow"],
    moduleIds: [],
    interfaces: ["Atlas gateway client (Phase 2B)"],
    environments: ["env.unknown"],
    responsibleParty: k("Endless Technologies", repoSource("scope note")),
    risks: [
      "Superseded claim: onsite-hero-app was once attributed to HomeFlow; corrected 2026-08-28",
    ],
    openQuestionIds: ["q.repo-identity"],
    health: { "provenance-confidence": "strained", deployment: "unknown" },
  },
  {
    id: "product.cropzero",
    kind: "product",
    name: "CropZero",
    domain: "cropzero",
    lifecycle: "building",
    purpose: k(
      "Semantic reframing protocol and reference engine. Platform-neutral by design; incubated inside the Atlas repository but not dependent on it.",
      repoSource("src/cropzero/README.md"),
    ),
    repositoryIds: ["repo.atlas"],
    moduleIds: [],
    interfaces: ["cropzero-protocol/v0.1", "CropZero SDK", "Conformance suite"],
    environments: ["env.preview"],
    responsibleParty: k("Endless Technologies", repoSource("scope note")),
    risks: ["Host coupling could re-enter through the reference console"],
    openQuestionIds: [],
    health: {
      correctness: "fair",
      tests: "strong",
      documentation: "fair",
      deployment: "unknown",
      "provenance-confidence": "fair",
    },
  },
  {
    id: "product.witness",
    kind: "product",
    name: "Witness",
    domain: "witness",
    lifecycle: "building",
    purpose: k(
      "Offline-first tamper-evident field observation protocol: immutable originals, separately provenanced derivatives, device-signed chain.",
      repoSource("src/witness/README.md"),
    ),
    repositoryIds: ["repo.atlas"],
    moduleIds: [],
    interfaces: ["witness-protocol/v0.1", "Witness SDK", "Installable PWA console"],
    environments: ["env.preview"],
    responsibleParty: k("Endless Technologies", repoSource("scope note")),
    risks: ["Device key custody is unresolved outside the browser origin"],
    openQuestionIds: [],
    health: {
      correctness: "fair",
      tests: "strong",
      documentation: "fair",
      deployment: "unknown",
      security: "fair",
    },
  },
];


// ── Modules ──────────────────────────────────────────────────────────────

export const MODULES: SoftwareNode[] = [
  mod("module.registry", "Registry Framework", "Universal Registry Framework: seven duties per registry.", "src/modules/registry"),
  mod("module.gateway", "Atlas Gateway", "Capability grants, tokens, proposal queue, PII refusal.", "src/modules/gateway"),
  mod("module.auditability", "Recursive Auditability", "Spiral core, event and relationship timelines, typed absence.", "src/modules/auditability"),
  mod("module.cosmos", "Cosmos", "Spatial projection of the substrate.", "src/modules/cosmos"),
  mod("module.cloud", "Cloud adapters", "BigQuery read-only guard, budgets, health.", "src/modules/cloud"),
  mod("module.constitution", "Constitution", "Doctrine evaluators and restraint charter.", "src/modules/constitution"),
  mod("module.software", "Software Hub", "This domain: software as a living system.", "src/modules/software"),
  mod("module.diamond", "Diamond", "Governed security validation: attested targets, passive probes, recorded refusals.", "src/modules/diamond"),
];

function mod(id: string, name: string, purpose: string, path: string): SoftwareNode {
  return {
    id,
    kind: "module",
    name,
    domain: "atlas",
    productId: "product.atlas",
    repositoryId: "repo.atlas",
    lifecycle: id === "module.software" ? "building" : "operating",
    purpose: k(purpose, repoSource(path)),
    health: { correctness: "fair", tests: "fair", documentation: "fair" },
  };
}

// ── Environments and deployments ─────────────────────────────────────────

export const ENVIRONMENTS: EnvironmentRecord[] = [
  {
    id: "env.preview",
    name: "Atlas preview",
    tier: "preview",
    deployedVersion: k("Release 1 + holonarchy homepage", observed("build log")),
    health: { availability: "strong", deployment: "strong" },
    connectedServiceIds: ["service.supabase", "service.gateway"],
    responsibleRepositoryId: "repo.atlas",
    branch: k("main", observed("sync settings")),
    activeIncidents: k(0, observed("no reported incidents")),
    configurationProvenance: k("wrangler.jsonc + project env", observed("wrangler.jsonc")),
  },
  {
    id: "env.production",
    name: "Atlas production",
    tier: "production",
    deployedVersion: u("never-existed", "Atlas has not been published yet — should Release 1 be published?"),
    health: { availability: "unknown", deployment: "unknown" },
    connectedServiceIds: ["service.supabase"],
    responsibleRepositoryId: "repo.atlas",
    branch: k("main", observed("sync settings")),
    activeIncidents: u("never-existed"),
    configurationProvenance: u("not-yet-declared"),
  },
  {
    id: "env.unknown",
    name: "HomeFlow environments",
    tier: "other",
    deployedVersion: u("cannot-locate"),
    health: { availability: "unknown" },
    connectedServiceIds: [],
    branch: u("cannot-locate"),
    activeIncidents: u("status-unknown"),
    configurationProvenance: u("cannot-locate"),
  },
];

export const DEPLOYMENTS: DeploymentRecord[] = [
  {
    id: "deploy.release-1",
    environmentId: "env.preview",
    repositoryId: "repo.atlas",
    version: k("Release 1", observed("mem/doctrine/compilation-release-1.md")),
    at: k("2026-08-21", observed("compilation record")),
    outcome: "succeeded",
    authorisedBy: k("Steward", observed("compilation record")),
  },
  {
    id: "deploy.homepage",
    environmentId: "env.preview",
    repositoryId: "repo.atlas",
    version: k("Holonarchy homepage", observed("src/routes/index.tsx")),
    at: k("2026-08-22", observed("session log")),
    outcome: "succeeded",
    authorisedBy: k("Steward", observed("session log")),
  },
];

// ── Dependencies ─────────────────────────────────────────────────────────

export const DEPENDENCIES: DependencyRecord[] = [
  dep("dep.tanstack-start", "@tanstack/react-start", "platform", "^1", "Server functions, SSR entry, routing substrate.", ["repo.atlas"], [], true),
  dep("dep.react", "react", "platform", "^19", "Rendering substrate.", ["repo.atlas"], [], true),
  dep("dep.supabase", "@supabase/supabase-js", "direct", "^2", "Identity, storage and registry persistence.", ["repo.atlas"], ["Single identity provider for the whole substrate"], true),
  dep("dep.tailwind", "tailwindcss", "direct", "^4", "Design language implementation.", ["repo.atlas"], [], false),
  dep("dep.zod", "zod", "direct", "^3", "Contract validation at every boundary.", ["repo.atlas"], [], false),
  dep("dep.vitest", "vitest", "direct", "^3", "Release gate test floor.", ["repo.atlas"], [], false),
  {
    id: "dep.google-maps",
    name: "Google Maps Platform",
    dependencyClass: "external",
    versionConstraint: u("never-existed"),
    purpose: k("Street View hero imagery for property objects.", observed("connector list")),
    usedBy: ["repo.atlas"],
    concerns: ["Billing exposure if quota unbounded"],
    singlePointOfFailure: false,
    abandoned: k(false, observed("connector list")),
    provenance: observed("linked connector"),
  },
  {
    id: "dep.github",
    name: "GitHub (Endless-Technologies org)",
    dependencyClass: "external",
    versionConstraint: u("never-existed"),
    purpose: k("Code hosting, review authority and public provenance surface.", observed("steward statement")),
    usedBy: ["repo.atlas", "repo.onsite-hero"],
    concerns: ["Organisation move invalidated prior app installs", "Frozen pull requests unresolved"],
    singlePointOfFailure: true,
    abandoned: k(false, observed("sync settings")),
    provenance: observed("sync settings screenshot"),
  },
  {
    id: "dep.google-cloud",
    name: "Google Cloud (Vertex, BigQuery, Run, Storage)",
    dependencyClass: "external",
    versionConstraint: u("not-yet-declared"),
    purpose: u("not-yet-declared", "Which Google Cloud services does Atlas actually require at Release 1?"),
    usedBy: ["repo.atlas"],
    concerns: ["Credentials not fully wired", "Budget ceiling enforcement untested in production"],
    singlePointOfFailure: false,
    abandoned: u("status-unknown"),
    provenance: observed("src/modules/cloud"),
  },
];

function dep(
  id: string,
  name: string,
  dependencyClass: DependencyRecord["dependencyClass"],
  version: string,
  purpose: string,
  usedBy: string[],
  concerns: string[],
  spof: boolean,
): DependencyRecord {
  return {
    id,
    name,
    dependencyClass,
    versionConstraint: k(version, observed("package.json")),
    purpose: k(purpose, repoSource("package.json")),
    usedBy,
    concerns,
    singlePointOfFailure: spof,
    abandoned: k(false, observed("package.json")),
    provenance: observed("package.json"),
  };
}

// ── Events and observations (deliberately distinct objects) ──────────────

export const EVENTS: SoftwareEvent[] = [
  ev("evt.release-1", "2026-08-21T09:00:00Z", "release.compiled", "product.atlas", "Release 1 compiled; C17 and C18 ratified.", "thr.draft-publish"),
  ev("evt.org-move", "2026-08-22T02:00:00Z", "repository.transferred", "repo.atlas", "Atlas repository moved from personal account to Endless-Technologies."),
  ev("evt.app-reinstall", "2026-08-22T05:00:00Z", "integration.reinstalled", "dep.github", "Lovable GitHub App reinstalled at organisation level with all-repository access."),
  ev("evt.homepage", "2026-08-22T12:00:00Z", "surface.rewritten", "product.atlas", "Homepage restated as the living form of the holonarchy."),
  ev("evt.software-hub", "2026-08-22T22:00:00Z", "domain.opened", "module.software", "Software Hub declared as a new domain projection.", "thr.suggestion-execution"),
];

function ev(
  id: string,
  at: string,
  verb: string,
  subjectId: string,
  summary: string,
  thresholdId?: string,
): SoftwareEvent {
  return { id, at, verb, subjectId, summary, provenance: observed("session log"), thresholdId };
}

export const OBSERVATIONS: SoftwareObservation[] = [
  {
    id: "obs.remote-mismatch",
    at: "2026-08-22T06:00:00Z",
    subjectId: "repo.atlas",
    statement:
      "Sandbox origin points at Lovable private transport, which is not evidence that GitHub sync is broken. Two different transports were conflated.",
    fromEventIds: ["evt.org-move", "evt.app-reinstall"],
    evidence: k("git remote inspection + Lovable sync settings screenshot", observed("session log")),
    status: "explained",
  },
  {
    id: "obs.repo-ambiguity",
    at: "2026-08-22T06:30:00Z",
    subjectId: "repo.onsite-hero",
    statement:
      "The connected repository is onsite-hero-app while the frozen pull requests were discussed as Atlas. Repository identity is unresolved.",
    fromEventIds: ["evt.app-reinstall"],
    evidence: k("sync settings screenshot", observed("session log")),
    // Superseded by obs.repo-attribution. Statement preserved verbatim.
    status: "explained",
  },
  {
    id: "obs.repo-attribution",
    at: "2026-08-28T20:00:00Z",
    subjectId: "repo.onsite-hero",
    statement:
      "onsite-hero-app is the historical Lovable slug of THIS Atlas/HTC repository, not the Home Flow AI product repository. Home Flow AI (project bf557339-512f-4d4a-bd60-035578465ed6) remains its own software identity and owns its own domain truth. HomeFlow's repository URL stays typed unknown until a concrete URL is evidenced.",
    fromEventIds: ["evt.app-reinstall"],
    evidence: k(
      "this repository: Atlas route tree, supabase/migrations, src/modules/* — none of which model HomeFlow's domain",
      observed("architecture federation pass 2026-08-28"),
    ),
    status: "explained",
  },
  {
    id: "obs.test-floor",
    at: "2026-08-21T09:30:00Z",
    subjectId: "repo.atlas",
    statement: "Test count rose to 2067 with no runtime regression; correctness confidence is high but coverage of the gateway path remains untested end to end.",
    fromEventIds: ["evt.release-1"],
    evidence: k("release gate run", observed("test output")),
    status: "open",
  },
  {
    id: "obs.constraint-pressure",
    at: "2026-08-22T22:05:00Z",
    subjectId: "product.atlas",
    statement:
      "Atlas has large declared capacity but narrow practical freedom: most requests must be refused, deferred or reshaped to fit the scope boundary.",
    fromEventIds: ["evt.software-hub"],
    evidence: k("mem/features/deferred-atlas-scope.md", repoSource("mem")),
    status: "open",
  },
];

// ── Decisions ────────────────────────────────────────────────────────────

export const DECISIONS: SoftwareDecision[] = [
  {
    id: "dec.software-as-projection",
    at: k("2026-08-22", observed("session log")),
    question: "Should the Software Hub introduce a new ontology or project the existing one?",
    context:
      "Software development introduces nouns (repository, pull request, deployment) that look primitive but may only be implementations of Identity, Event and Relationship.",
    optionsConsidered: [
      "New software ontology with its own primitives",
      "Projection of the existing substrate with discrepancies surfaced as questions",
      "Reuse the industry hub manifest unchanged",
    ],
    chosen: k("Projection of the existing substrate with discrepancies surfaced as questions", observed("session log")),
    rejected: ["New software ontology with its own primitives", "Reuse the industry hub manifest unchanged"],
    evidence: ["System Architect skill: extend before adding", "C17 typed absence already models unknown fields"],
    constraintIds: ["con.no-sixth-layer", "con.scope-boundary"],
    consequence: k("Software Hub is read-mostly and declarative until a real source of software truth is connected.", observed("this build")),
    reversibility: "reversible",
    responsibleParty: k("Steward + Atlas", observed("session log")),
    linkedEventIds: ["evt.software-hub"],
    linkedObservationIds: ["obs.constraint-pressure"],
    reassessment: u("not-yet-declared", "Re-evaluate once GitHub API data flows in — does Repository survive as a substrate?"),
    lifecycle: "approved",
  },
  {
    id: "dec.separate-repos",
    at: k("2026-08-19", observed("scope note")),
    question: "Should Atlas absorb HomeFlow?",
    context: "Atlas is the orchestration layer; HomeFlow is the product layer.",
    optionsConsidered: ["Merge repositories", "Keep separate with documented contracts"],
    chosen: k("Keep separate with documented contracts", repoSource("mem/features/deferred-atlas-scope.md")),
    rejected: ["Merge repositories"],
    evidence: ["Boundary discipline in workspace doctrine"],
    constraintIds: ["con.scope-boundary", "con.no-pii"],
    consequence: k("Integration happens through atlas-entity/v1, atlas-event/v1 and atlas-knowledge/v1 only.", repoSource("src/contracts")),
    reversibility: "costly",
    responsibleParty: k("Steward", repoSource("scope note")),
    linkedEventIds: [],
    linkedObservationIds: ["obs.repo-ambiguity"],
    reassessment: u("not-yet-declared"),
    lifecycle: "released",
  },
  {
    id: "dec.mocked-labelling",
    at: k("2026-08-22", observed("this build")),
    question: "How should software data that Atlas cannot yet observe be represented?",
    context: "Live GitHub, registry and deployment data is not connected to this surface.",
    optionsConsidered: ["Plausible placeholder values", "Empty states", "Typed absence with explicit unknown reasons"],
    chosen: k("Typed absence with explicit unknown reasons", repoSource("src/modules/software/types.ts")),
    rejected: ["Plausible placeholder values", "Empty states"],
    evidence: ["Preserve the Path doctrine", "C17 absence kinds"],
    constraintIds: ["con.no-fabrication"],
    consequence: k("Every registry card can show Unknown as an inspectable state and generate a question.", repoSource("src/modules/software")),
    reversibility: "reversible",
    responsibleParty: k("Atlas", observed("this build")),
    linkedEventIds: ["evt.software-hub"],
    linkedObservationIds: [],
    reassessment: u("not-yet-declared"),
    lifecycle: "released",
  },
];

// ── Constraints ──────────────────────────────────────────────────────────

export const CONSTRAINTS: ConstraintRecord[] = [
  con("con.no-sixth-layer", "No sixth spine layer", "architectural", "New work extends Identity, Events, Relationships, Evidence or Stewardship. It never becomes a sixth layer.", ["product.atlas", "module.software"], "useful", "Prevents parallel systems and ontology drift."),
  con("con.scope-boundary", "Atlas is orchestration only", "policy", "Product-layer features belong to HomeFlow; Atlas exposes contracts instead.", ["product.atlas", "product.homeflow"], "useful", "Keeps repositories separable and independently deployable."),
  con("con.no-pii", "No PII across the boundary", "security", "Cross-boundary data carries opaque pseudonymous references only.", ["module.gateway"], "useful", "Ratified with the Phase 2 knowledge slice."),
  con("con.no-fabrication", "Never fabricate to complete a view", "policy", "Unknown values stay unknown and remain inspectable.", ["module.software", "module.auditability"], "useful", "Preserve the Path — absence must be typed."),
  con("con.release-freeze", "Release 1 doctrine freeze", "temporal", "Doctrine compiled at Release 1 may not be silently amended.", ["product.atlas"], "unknown-purpose", "Unclear how a post-release amendment is meant to be proposed."),
  con("con.deferred-seeds", "Deferred seeds stay deferred", "authority", "Saint Nick, Diamond, Skill Garden and additional hubs are not authorised for implementation.", ["product.atlas"], "overhead", "Correct as governance, but it now consumes a visible share of usable state-space."),
  con("con.grants", "Every public table needs RLS plus GRANTs", "security", "Migrations that create tables must grant explicitly in the same migration.", ["repo.atlas"], "useful", "Data API returns permission errors otherwise."),
  con("con.no-node-only", "Worker-compatible dependencies only", "technical", "Server code runs on workerd; Node-only packages are rejected.", ["repo.atlas"], "useful", "Native addons and child_process are unavailable."),
  con("con.gateway-token", "Gateway token absent", "dependency", "No issued token, so contract round-trips cannot be exercised end to end.", ["module.gateway", "product.homeflow"], "obsolete", "Was a safety measure during Phase 2; now blocks verification more than it protects."),
];

function con(
  id: string,
  name: string,
  constraintType: ConstraintRecord["constraintType"],
  statement: string,
  constrains: string[],
  verdict: ConstraintRecord["verdict"],
  rationale: string,
): ConstraintRecord {
  return {
    id,
    name,
    constraintType,
    statement,
    constrains,
    verdict,
    rationale: k(rationale, repoSource("doctrine")),
    provenance: repoSource("mem/doctrine"),
  };
}

// ── Agents ───────────────────────────────────────────────────────────────

export const AGENTS: AgentRecord[] = [
  {
    id: "agent.alice",
    name: "Alice",
    purpose: "Interpretive continuity across Atlas domains; asks what is true here and what should be tested next.",
    permissions: ["read:registries", "propose:questions", "propose:decisions"],
    currentAuthority: "propose",
    allowedActions: ["Observe", "Ask questions", "Propose decisions", "Flag contradictions"],
    prohibitedActions: ["Merge changes", "Deploy", "Grant permissions", "Delete provenance"],
    connectedDomains: ["atlas", "software"],
    connectedRepositoryIds: ["repo.atlas"],
    recentActions: ["Opened the Software Hub domain", "Raised the Repository-as-substrate question"],
    decisionsInfluenced: ["dec.software-as-projection"],
    consequenceBoundary: "Proposals only. No irreversible action without steward authorisation.",
    provenance: repoSource("mem/index.md"),
  },
  {
    id: "agent.steward",
    name: "Steward",
    purpose: "Holds doctrine, restraint and the release boundary.",
    permissions: ["read:all", "ratify:doctrine", "authorise:threshold"],
    currentAuthority: "act-bounded",
    allowedActions: ["Ratify doctrine", "Authorise threshold crossings", "Freeze releases"],
    prohibitedActions: ["Bypass audit", "Rewrite history"],
    connectedDomains: ["atlas"],
    connectedRepositoryIds: ["repo.atlas"],
    recentActions: ["Compiled Release 1", "Declared seven unresolved contradictions"],
    decisionsInfluenced: ["dec.separate-repos"],
    consequenceBoundary: "Authority is explicit and logged; identity may vary, authority may not.",
    provenance: repoSource("mem/doctrine/compilation-release-1.md"),
  },
  {
    id: "agent.lovable",
    name: "Lovable build agent",
    purpose: "Implements approved changes inside the Atlas repository.",
    permissions: ["read:repo", "write:repo", "run:tests"],
    currentAuthority: "act-delegated",
    allowedActions: ["Edit files", "Run tests", "Run builds", "Apply approved migrations"],
    prohibitedActions: ["Publish without request", "Reactivate deferred seeds", "Modify HomeFlow"],
    connectedDomains: ["atlas", "software"],
    connectedRepositoryIds: ["repo.atlas"],
    recentActions: ["Homepage restatement", "Software Hub build"],
    decisionsInfluenced: ["dec.mocked-labelling"],
    consequenceBoundary: "Repository-scoped writes; no production publish, no deferred-seed activation.",
    provenance: observed("session log"),
  },
  {
    id: "agent.copilot",
    name: "GitHub Copilot / Codex",
    purpose: "External contribution agent operating on pull requests.",
    permissions: [],
    currentAuthority: "none",
    allowedActions: [],
    prohibitedActions: ["Unreviewed merge"],
    connectedDomains: ["software"],
    connectedRepositoryIds: ["repo.onsite-hero"],
    recentActions: ["Authored pull requests currently frozen"],
    decisionsInfluenced: [],
    consequenceBoundary: "Unknown — authority has not been declared inside Atlas.",
    provenance: mockedFrom("stated by steward; not observed by Atlas"),
  },
];

// ── Thresholds ───────────────────────────────────────────────────────────

export const THRESHOLDS: ThresholdRecord[] = [
  thr("thr.read-write", "read", "write", "Repository write permission", "Lovable build agent, steward-directed", false, "Every write is committed and attributable."),
  thr("thr.branch-merge", "branch", "merge", "Pull request review", undefined, false, "Frozen PRs sit exactly here — proposed transition, unauthorised."),
  thr("thr.test-deploy", "test", "deploy", "Release gate (build + tests)", "Steward", true, "Preview deploys are reversible; production publish is not yet crossed."),
  thr("thr.suggestion-execution", "suggestion", "execution", "Steward approval of a plan", "Steward", true, "Software Hub was proposed, approved, then built."),
  thr("thr.internal-external", "internal", "external", "Atlas Gateway capability grant", undefined, false, "No token issued, so nothing has crossed."),
  thr("thr.draft-publish", "draft", "publish", "Doctrine compilation", "Steward", false, "Release 1 crossed this boundary."),
];

function thr(
  id: string,
  from: string,
  to: string,
  guardedBy: string,
  authorisedBy: string | undefined,
  reversible: boolean,
  note: string,
): ThresholdRecord {
  return {
    id,
    from,
    to,
    guardedBy,
    authorisedBy: authorisedBy ? k(authorisedBy, observed("session log")) : u("status-unknown", `Who authorises ${from} → ${to}?`),
    reversible,
    note,
  };
}

// ── Changes ──────────────────────────────────────────────────────────────

export const CHANGES: ChangeRecord[] = [
  {
    id: "chg.pr8",
    kind: "pull-request",
    reference: "#8",
    title: "Frozen pull request 8",
    repositoryId: "repo.onsite-hero",
    state: "proposed",
    eventIds: [],
    observationIds: ["obs.repo-ambiguity"],
    mocked: true,
    note: "Declared by the steward; Atlas has not read this PR. Repository attribution unverified.",
  },
  {
    id: "chg.pr9",
    kind: "pull-request",
    reference: "#9",
    title: "Frozen pull request 9",
    repositoryId: "repo.onsite-hero",
    state: "proposed",
    eventIds: [],
    observationIds: ["obs.repo-ambiguity"],
    mocked: true,
    note: "Declared by the steward; Atlas has not read this PR.",
  },
  {
    id: "chg.release-1",
    kind: "release",
    reference: "Release 1",
    title: "Doctrine compilation and release gate",
    repositoryId: "repo.atlas",
    state: "released",
    decisionId: "dec.separate-repos",
    eventIds: ["evt.release-1"],
    observationIds: ["obs.test-floor"],
    deploymentId: "deploy.release-1",
  },
  {
    id: "chg.homepage",
    kind: "commit",
    reference: "holonarchy homepage",
    title: "Homepage restated around the holonarchy",
    repositoryId: "repo.atlas",
    state: "released",
    eventIds: ["evt.homepage"],
    observationIds: [],
    deploymentId: "deploy.homepage",
  },
  {
    id: "chg.software-hub",
    kind: "branch",
    reference: "software-hub",
    title: "Software Hub domain surface",
    repositoryId: "repo.atlas",
    state: "building",
    decisionId: "dec.software-as-projection",
    eventIds: ["evt.software-hub"],
    observationIds: ["obs.constraint-pressure"],
  },
];

// ── Questions and pressure ───────────────────────────────────────────────

export const QUESTIONS: OpenQuestion[] = [
  q("q.repo-identity", "Do the frozen pull requests belong to Atlas or to onsite-hero-app?", ["repo.atlas", "repo.onsite-hero", "chg.pr8", "chg.pr9"], "ownership", "Two repositories are being treated as one; provenance of the frozen work is unresolved."),
  q("q.repo-substrate", "Is Repository a substrate, or only an implementation container for Modules?", ["repo.atlas", "module.registry"], "ontology", "If it is only a container, Repository should not be a first-class registry."),
  q("q.place", "Does software require Place, or is Environment a sufficient substitute?", ["env.preview", "env.production"], "ontology", "Place survived construction intact; software may distort it."),
  q("q.deployment-kind", "Is Deployment an Event, a Transition, or both?", ["deploy.release-1", "thr.test-deploy"], "lifecycle", "Determines whether Deployment deserves its own registry."),
  q("q.dependency-entity", "When does a Dependency stop being a relationship and become an entity?", ["dep.github", "dep.google-cloud"], "dependency", "External dependencies with their own lifecycle behave like entities."),
  q("q.permissions-constraints", "Are permissions simply Constraints, or a distinct form of authority?", ["agent.copilot", "con.deferred-seeds"], "constraint", "Collapsing them would simplify the model — or lose the authority distinction."),
  {
    // Original state preserved below in stateHistory[0]; this record is
    // appended to, never rewritten.
    ...q(
      "q.ownership-stewardship",
      "Does Ownership differ fundamentally from Stewardship in software?",
      ["repo.atlas", "agent.steward", "identity.atlas", "person.jarrod-cobb", "org.endless-technologies"],
      "ownership",
      "Construction distinguished them clearly; software conflates them in Git.",
    ),
    status: "under-test",
    stateHistory: [
      {
        status: "open",
        at: "2026-08-08T00:00:00.000Z",
        source: "Software Hub ontology pass — original question declaration.",
        relationToPrior: "initial",
        evidence: "src/modules/software/registry.ts QUESTIONS (Release 1 compilation).",
        statement:
          "OPEN: ownership and stewardship were declared as one unresolved question; Git conflates them under repository ownership.",
      },
      {
        status: "under-test",
        at: "2026-08-25T16:40:00.000Z",
        source: "Steward statement (Jarrod Cobb), ontology/provenance refinement request.",
        relationToPrior: "answer-candidate",
        evidence: "src/modules/software/identity-ontology.ts · mem/doctrine/identity-parentage-stewardship-ownership.md",
        statement:
          "ANSWER CANDIDATE: identity, parentage, stewardship and legal ownership are four distinct relationship types. The prior OPEN state is preserved, not replaced.",
      },
    ],
    answerCandidate: {
      statement:
        "Yes. identity = self; parent = provenance relationship; founder = historical provenance role; steward = responsibility relationship; owner = legal or asset relationship where applicable. A parent is provenance, a steward is responsibility, and neither by itself grants ownership of another identity.",
      at: "2026-08-25T16:40:00.000Z",
      source: "Steward statement (Jarrod Cobb).",
      evidence:
        "ONTOLOGY_ROLES, ONTOLOGY_RELATIONS and ONTOLOGY_WITHHELD in src/modules/software/identity-ontology.ts.",
      invariants: ONTOLOGY_INVARIANTS,
      unresolved: [
        "Git itself still exposes only one ownership notion; the four-way distinction is Atlas-side and cannot yet be read back from the host platform.",
        "`owned-by` remains on repo.atlas → agent.lovable from the earlier model; it is retained rather than silently rewritten, and its correct kind is not yet established.",
        "Whether stewardship should carry its own lifecycle ladder (assumed → active → handed over → withdrawn) is not decided.",
      ],
    },
  },
  q("q.module-used", "Which declared Atlas modules are still actually exercised at runtime?", ["module.cosmos", "module.cloud"], "purpose", "Unexercised modules accumulate maintenance cost without evidence of value."),
];

function q(
  id: string,
  question: string,
  aboutIds: string[],
  category: OpenQuestion["category"],
  whyItMatters: string,
): OpenQuestion {
  return { id, question, aboutIds, category, status: "open", whyItMatters };
}

export const PRESSURE: PressureProbe[] = [
  {
    id: "pressure.repository",
    assumption: "Repository is a first-class software substrate.",
    probe: "Model a product whose modules are generated rather than stored — no repository at all.",
    wouldFalsifyBy: "If the product remains fully describable, Repository is an implementation container, not a substrate.",
  },
  {
    id: "pressure.place",
    assumption: "Software has no Place, only Environment.",
    probe: "Introduce a data-residency requirement and an on-premise deployment.",
    wouldFalsifyBy: "If residency cannot be expressed without Place, Place survives into software intact.",
  },
  {
    id: "pressure.dependency",
    assumption: "Dependency is a relationship, not an entity.",
    probe: "Track an abandoned external dependency through its own lifecycle and successor.",
    wouldFalsifyBy: "If it needs its own events, provenance and lifecycle, it is an entity.",
  },
  {
    id: "pressure.event-observation",
    assumption: "Event and Observation are genuinely different objects here.",
    probe: "Find a software fact that is simultaneously both and cannot be split.",
    wouldFalsifyBy: "A single indivisible case would collapse the distinction in this domain.",
  },
  {
    id: "pressure.constraint-space",
    assumption: "Constraints protect more capacity than they consume.",
    probe: "Measure how many requests in one milestone were refused, deferred or reshaped by governance rather than by technical limits.",
    wouldFalsifyBy: "A majority would show constraint-space exceeding usable state-space.",
  },
];

// ── Relationships ────────────────────────────────────────────────────────

export const RELATIONS: SoftwareRelation[] = [
  rel("product.atlas", "repo.atlas", "contains", "declared"),
  rel("product.homeflow", "repo.homeflow", "contains", "declared"),
  rel(
    "product.atlas",
    "repo.onsite-hero",
    "contains",
    "observed",
    "Corrected 2026-08-28: onsite-hero-app is this Atlas repository's historical slug. Supersedes the earlier product.homeflow attribution, preserved in obs.repo-ambiguity.",
  ),
  ...MODULES.map((m) => rel("repo.atlas", m.id, "contains", "declared")),
  rel("product.homeflow", "product.atlas", "consumes-from", "declared", "Via atlas-entity/v1, atlas-event/v1, atlas-knowledge/v1."),
  rel("repo.atlas", "product.cropzero", "contains", "observed", "Incubated in-repo at src/cropzero; platform-neutral by design."),
  rel("repo.atlas", "product.witness", "contains", "observed", "Incubated in-repo at src/witness; platform-neutral by design."),

  rel("repo.atlas", "dep.supabase", "depends-on", "observed"),
  rel("repo.atlas", "dep.tanstack-start", "depends-on", "observed"),
  rel("repo.atlas", "dep.google-maps", "depends-on", "observed"),
  rel("repo.atlas", "dep.github", "depends-on", "observed"),
  rel("repo.atlas", "dep.google-cloud", "depends-on", "inferred", "Adapters exist; live credentials unconfirmed."),
  rel("repo.atlas", "env.preview", "deploys-to", "observed"),
  rel("repo.atlas", "env.production", "deploys-to", "declared", "Declared target; nothing published yet."),
  rel("module.gateway", "con.no-pii", "governed-by", "declared"),
  rel("module.software", "con.no-fabrication", "governed-by", "declared"),
  rel("repo.atlas", "agent.lovable", "owned-by", "declared"),
  rel("module.software", "dec.software-as-projection", "generated-from", "declared"),
  rel("repo.atlas", "module.registry", "documented-by", "declared"),
  rel("repo.atlas", "dep.vitest", "tested-by", "observed"),
  // Separated identity ontology: founded-by / parent-provenance / stewarded-by /
  // legal-owner-of-asset. Declared independently in ./identity-ontology.
  ...ONTOLOGY_RELATIONS,
];

function rel(
  from: string,
  to: string,
  kind: SoftwareRelation["kind"],
  confidence: SoftwareRelation["confidence"],
  note?: string,
): SoftwareRelation {
  return { from, to, kind, confidence, note };
}

// ── Lifecycles ───────────────────────────────────────────────────────────

export const LIFECYCLES: LifecycleModel[] = [
  { appliesTo: "product", states: ["idea", "proposed", "approved", "building", "released", "operating", "deprecated", "archived"], note: "Full ladder." },
  { appliesTo: "repository", states: ["building", "operating", "deprecated", "archived"], note: "A repository is never an idea; it exists or it does not." },
  { appliesTo: "module", states: ["proposed", "building", "testing", "operating", "deprecated"], note: "Modules rarely archive independently of their repository." },
  { appliesTo: "decision", states: ["proposed", "approved", "released", "deprecated"], note: "A superseded decision is deprecated, never deleted." },
  { appliesTo: "deployment", states: ["building", "released", "archived"], note: "Deployments do not deprecate; they are superseded." },
  { appliesTo: "agent", states: ["proposed", "operating", "deferred", "archived"], note: "Agents may be declared without authority." },
];

// ── Derived helpers ──────────────────────────────────────────────────────

export const ALL_NODES: SoftwareNode[] = [...PRODUCTS, ...REPOSITORIES, ...MODULES];

export function nodeLabel(id: string): string {
  const n = ALL_NODES.find((x) => x.id === id);
  if (n) return n.name;
  return (
    ONTOLOGY_ACTORS.find((a) => a.id === id)?.name ??
    DEPENDENCIES.find((d) => d.id === id)?.name ??
    ENVIRONMENTS.find((e) => e.id === id)?.name ??
    AGENTS.find((a) => a.id === id)?.name ??
    CONSTRAINTS.find((c) => c.id === id)?.name ??
    DECISIONS.find((d) => d.id === id)?.question ??
    CHANGES.find((c) => c.id === id)?.title ??
    id
  );
}

export function relationsFor(id: string): SoftwareRelation[] {
  return RELATIONS.filter((r) => r.from === id || r.to === id);
}
