// Extraction-readiness projection — Hubs, HomeFlow, Diamond Suite.
//
// A read-only assessment against the twenty governing fields. It extracts
// nothing, moves no truth ownership, creates no repository and grants no
// authority. Absence stays typed: an unknown field says so rather than
// resolving to a comfortable default.
//
// Canonical truth ownership only ever moves through
// `evaluateTruthOwnerTransfer`; being "ready" is not being transferred.

export type ExtractionRiskScore = "low" | "moderate" | "high" | "unknown";

/** A fact that is genuinely absent, rather than empty. */
export const UNKNOWN = "unknown — typed absence, not a negative claim" as const;

export interface ExtractionReadiness {
  /** 1 */ boundedIdentity: string;
  /** 2 */ sourceDirectories: readonly string[];
  /** 3 */ canonicalTruthOwners: readonly string[];
  /** 4 */ databaseOwnership: string;
  /** 5 */ authOwnership: string;
  /** 6 */ contractsConsumedFromAtlas: readonly string[];
  /** 7 */ contractsExposedBackToAtlas: readonly string[];
  /** 8 */ eventProducers: readonly string[];
  /** 9 */ eventConsumers: readonly string[];
  /** 10 */ provenanceDependencies: readonly string[];
  /** 11 */ uiDependencies: readonly string[];
  /** 12 */ runtimeDependencies: readonly string[];
  /** 13 */ lovableProjectRelationship: string;
  /** 14 */ githubRepositoryEvidence: string;
  /** 15 */ deploymentEvidence: string;
  /** 16 */ blockersToIndependentOperation: readonly string[];
  /** 17 */ candidateFutureRepoName: string;
  /** 18 */ extractionRiskScore: ExtractionRiskScore;
  /** 19 */ rollbackStrategy: string;
  /** 20 */ minimumConditionForSafeExtraction: string;
}

export const HUBS_READINESS: ExtractionReadiness = {
  boundedIdentity: "HTC / Home Trades Hub — procedural operating system for residential construction and maintenance; fused_pending_extraction inside Atlas.",
  sourceDirectories: [
    "src/modules/jobs",
    "src/modules/quotes",
    "src/modules/quote-modules",
    "src/modules/customers",
    "src/modules/properties",
    "src/modules/materials",
    "src/modules/pricing",
    "src/modules/finance",
    "src/modules/supplier-hub",
    "src/modules/construction-modules",
    "src/modules/trade-assistant",
  ],
  canonicalTruthOwners: [
    "product: job, quote, customer, property, pricing and supplier truth",
    "atlas: identity, events, relationships, provenance, permissions vocabulary",
  ],
  databaseOwnership: "Shared Atlas backend today; no separate product database exists.",
  authOwnership: "Atlas — product has no independent auth surface.",
  contractsConsumedFromAtlas: [
    "entity-core identity",
    "event spine envelopes",
    "permissions vocabulary",
    "provenance/evidence envelopes",
  ],
  contractsExposedBackToAtlas: ["none declared as a versioned contract"],
  eventProducers: ["job, quote and property workflow modules"],
  eventConsumers: ["dashboard, intelligence, auditability projections"],
  provenanceDependencies: ["document-intake", "provenance-intake", "auditability"],
  uiDependencies: ["shared Atlas UI primitives", "Mission Control visual language"],
  runtimeDependencies: ["Atlas server functions", "Atlas backend tables and RLS"],
  lovableProjectRelationship: "No separate Lovable project. Lives inside the Atlas project.",
  githubRepositoryEvidence: UNKNOWN,
  deploymentEvidence: "No independent deployment; served by Atlas only.",
  blockersToIndependentOperation: [
    "no subsystem dependency separation between hub domain tables and Atlas substrate",
    "no independent auth or database",
    "no versioned contract exposed back to Atlas",
    "no repository and no Lovable project",
  ],
  candidateFutureRepoName: "home-trades-hub",
  extractionRiskScore: "high",
  rollbackStrategy: "Nothing to roll back: no extraction attempted. Any future attempt keeps Atlas canonical until a transfer judgement returns 'transferred'.",
  minimumConditionForSafeExtraction:
    "A declared domain boundary with its own database and auth, a versioned Atlas-facing contract, and an evidenced truth-owner transfer.",
};

export const HOMEFLOW_READINESS: ExtractionReadiness = {
  boundedIdentity: "Home Flow AI — standalone spatial design/renovation product with a nested Atlas presence (dual_embodiment).",
  sourceDirectories: [
    "src/modules/homeflow-sync (Atlas-side seam only)",
    "src/modules/software/homeflow-evidence.ts",
    "src/routes/api/public/v1/integrations/homeflow",
  ],
  canonicalTruthOwners: [
    "product: all HomeFlow domain and product truth",
    "atlas: federation declaration, pseudonymous mappings, event/evidence handoff",
  ],
  databaseOwnership: "Product-owned; Atlas stores only pseudonymous mappings and handed-off events.",
  authOwnership: "Product-owned.",
  contractsConsumedFromAtlas: ["homeflow-boundary/v1", "atlas-provider read-only contract"],
  contractsExposedBackToAtlas: ["event ingress at /api/public/v1/integrations/homeflow/events"],
  eventProducers: ["HomeFlow product runtime"],
  eventConsumers: ["Atlas federation projection and evidence surfaces"],
  provenanceDependencies: ["Atlas evidence intake and federation registry (declaration only)"],
  uiDependencies: ["independent product UI; Atlas renders only read-only projections"],
  runtimeDependencies: ["independent product runtime"],
  lovableProjectRelationship:
    "Lovable project bf557339-512f-4d4a-bd60-035578465ed6, observed 2026-09-09; a Lovable project surface is not a Git remote.",
  githubRepositoryEvidence:
    "Directly observed 2026-09-11: private hometradescompany-director/homeflow, id 1362078936, default branch main, clone https://github.com/hometradescompany-director/homeflow.git. Prior 2026-09-09 no-match search preserved as historical only.",
  deploymentEvidence:
    "Preview only: https://id-preview--bf557339-512f-4d4a-bd60-035578465ed6.lovable.app, version 280aaee9ccbb7794b9cad7fe7b70f4b0e00b2093, unpublished. Production deployment is a typed absence.",
  blockersToIndependentOperation: [
    "no production deployment evidence",
    "Atlas-side federation edge standing not raised by draft evidence alone",
  ],
  candidateFutureRepoName: "homeflow (repository already exists)",
  extractionRiskScore: "low",
  rollbackStrategy: "Atlas retains only its federation declaration; removing the seam restores the prior state without touching product truth.",
  minimumConditionForSafeExtraction:
    "Already independent. Remaining condition is a steward recording the observed repository and deployment evidence canonically.",
};

export const DIAMOND_READINESS: ExtractionReadiness = {
  boundedIdentity: "Diamond — bounded defensive security interface (established); seed.diamond-runtime-expansion remains deferred and must NOT travel with an extraction.",
  sourceDirectories: ["src/modules/diamond", "src/routes/_app.more.diamond.tsx"],
  canonicalTruthOwners: [
    "atlas: Threshold Guardian doctrine, permissions vocabulary, receipts",
    "product (future): security findings and execution records",
  ],
  databaseOwnership: "Atlas today; no separate store.",
  authOwnership: "Atlas.",
  contractsConsumedFromAtlas: ["Threshold Guardian doctrine", "permissions vocabulary", "event spine"],
  contractsExposedBackToAtlas: ["bounded read-only report projection"],
  eventProducers: ["bounded Diamond console observations"],
  eventConsumers: ["Atlas auditability and receipts"],
  provenanceDependencies: ["RC-DIAMOND-001 (bounded)", "RC-DIAMOND-002 (readiness, not permission)"],
  uiDependencies: ["shared Atlas UI primitives"],
  runtimeDependencies: ["Atlas runtime; no autonomous scheduling, no third-party targets"],
  lovableProjectRelationship:
    "No separate Lovable project observed. Typed absence — a GitHub repository does not imply a Lovable embodiment.",
  githubRepositoryEvidence:
    "Directly observed 2026-09-11, revalidated 2026-09-12: private hometradescompany-director/diamond-security-suite, id 1364813057, default branch main, clone https://github.com/hometradescompany-director/diamond-security-suite.git, code search indexed. Earlier 'no repository' records (2026-09-10) are preserved as historical in DIAMOND_HISTORICAL_ABSENCES and no longer govern.",
  deploymentEvidence:
    "Served by Atlas only. No independent deployment observed or declared for the suite — typed absence. A repository is source custody, not a running system.",
  blockersToIndependentOperation: [
    "no Lovable project and no independent deployment observed for the suite",
    "no independent database or auth surface",
    "deferred runtime expansion must remain deferred and unexported",
    "Guardian doctrine is Atlas-canonical and may only be consumed, not copied as truth",
    "repository contents unobserved, so the Atlas-code lineage remains declared rather than proven",
  ],
  candidateFutureRepoName: "diamond-security-suite (repository already exists, observed 2026-09-12)",
  extractionRiskScore: "moderate",
  rollbackStrategy: "No extraction attempted; the bounded console stays in Atlas and the deferred seed stays guarded regardless of the repository's existence.",
  minimumConditionForSafeExtraction:
    "An explicit human promotion decision for anything beyond the bounded interface, an independent database and auth surface, and a transfer judgement that leaves Guardian doctrine canonically with Atlas. The repository alone satisfies none of these.",
};

export const EXTRACTION_READINESS: Readonly<Record<"hubs" | "homeflow" | "diamond", ExtractionReadiness>> = {
  hubs: HUBS_READINESS,
  homeflow: HOMEFLOW_READINESS,
  diamond: DIAMOND_READINESS,
};

/** Nothing in this module extracts, transfers or authorises anything. */
export const EXTRACTION_NO_CLAIMS = [
  "No product was extracted; no repository was created; no GitHub state was mutated.",
  "Readiness is an assessment, never a permission.",
  "Canonical truth ownership is unchanged for all three systems.",
  "seed.diamond-runtime-expansion remains deferred and fail-closed.",
] as const;
