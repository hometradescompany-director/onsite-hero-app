// Correction 3 — self-hosting assessment. Vendor-neutral, non-executing.
//
// Section G of the consolidation report previously read "Not attempted". This
// module replaces that with an actual assessment: what self-hosting Atlas and
// its bounded products would require, area by area, and who owns each concern
// today.
//
// It names no vendor, provisions nothing, prices nothing and recommends no
// migration. It is an inspection projection: reading it changes no
// infrastructure and authorises no move.

/** Which scope an area applies to. */
export type HostingScope =
  | "atlas_substrate" // the Atlas application and its constitutional spine
  | "bounded_product" // a product embodied within or beside Atlas
  | "both";

/** What kind of workload the area concerns. Kept explicitly distinct. */
export type WorkloadClass =
  | "ordinary_hosting" // serving an application and its static assets
  | "api_surface" // request/response endpoints and webhooks
  | "background_workers" // queues, schedules, long-running jobs
  | "model_inference" // running a model to produce output
  | "model_training"; // training or fine-tuning a model

export type OwnershipToday = "atlas_managed_platform" | "product_owned" | "unresolved";

export type SelfHostDifficulty = "routine" | "substantial" | "specialist";

export interface HostingArea {
  id: string;
  area: string;
  scope: HostingScope;
  workload: WorkloadClass;
  /** What self-hosting this area would actually require. */
  requirement: string;
  ownershipToday: OwnershipToday;
  difficulty: SelfHostDifficulty;
  /** Anything unproven stays typed rather than estimated. */
  unknowns: string[];
}

/**
 * The distinction that most often collapses in hosting conversations: ordinary
 * hosting, API serving, background workers, model inference and model training
 * are five different problems with five different cost and skill profiles.
 * Nothing here treats them as interchangeable.
 */
export const WORKLOAD_DISTINCTIONS: Record<WorkloadClass, string> = {
  ordinary_hosting:
    "Serving an application and its assets. Commodity: modest CPU and RAM, horizontal scaling, no specialised hardware.",
  api_surface:
    "Request/response endpoints, webhooks and public ingress. Adds authentication, input validation, abuse handling and availability obligations.",
  background_workers:
    "Queues, schedules and long-running jobs. Adds durable execution, retry semantics, idempotency and separate scaling from the request path.",
  model_inference:
    "Running a model to produce output. May require GPU or accelerator capacity, model weight storage, warm-start behaviour and per-request latency budgets utterly unlike ordinary hosting.",
  model_training:
    "Training or fine-tuning. Requires sustained accelerator capacity, large dataset storage and pipeline custody. It is a different discipline from inference and must never be assumed to be included in it.",
};

export const HOSTING_AREAS: readonly HostingArea[] = [
  {
    id: "cpu",
    area: "CPU",
    scope: "both",
    workload: "ordinary_hosting",
    requirement:
      "General-purpose compute sized to request volume, with headroom for build and test workloads separate from serving.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "routine",
    unknowns: ["Actual sustained request volume is unmeasured."],
  },
  {
    id: "gpu",
    area: "GPU / accelerators",
    scope: "atlas_substrate",
    workload: "model_inference",
    requirement:
      "Only required if inference moves in-house. Atlas currently reaches models through a managed gateway, so no accelerator is owned or operated.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "specialist",
    unknowns: [
      "Which models would need to be self-hosted, if any, is undecided.",
      "No inference latency or throughput target has been stated.",
    ],
  },
  {
    id: "ram",
    area: "RAM",
    scope: "both",
    workload: "ordinary_hosting",
    requirement: "Per-instance memory for the server runtime and its working set; scales with concurrency.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "routine",
    unknowns: [],
  },
  {
    id: "storage",
    area: "Block / filesystem storage",
    scope: "both",
    workload: "ordinary_hosting",
    requirement:
      "Durable storage for the database volume and build artefacts. The serving runtime itself is ephemeral and holds no durable state.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "routine",
    unknowns: ["Current data volume is unmeasured."],
  },
  {
    id: "database",
    area: "Database",
    scope: "both",
    workload: "api_surface",
    requirement:
      "A managed or self-run relational database with row-level access control, migrations, connection pooling and point-in-time recovery. This is the single hardest component to self-host responsibly.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: ["Bounded products currently share the Atlas database; per-product separation is unresolved."],
  },
  {
    id: "object_storage",
    area: "Object storage",
    scope: "both",
    workload: "ordinary_hosting",
    requirement: "Bucketed blob storage with access policies, lifecycle rules and signed access for user files.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "routine",
    unknowns: [],
  },
  {
    id: "containers",
    area: "Container / runtime orchestration",
    scope: "both",
    workload: "ordinary_hosting",
    requirement:
      "A scheduler that places, restarts and rolls out the runtime. Today the runtime is an edge worker deployed by the platform, so no orchestrator is operated.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: ["Whether the current edge runtime's constraints survive a move to a generic container host."],
  },
  {
    id: "workers",
    area: "Background workers and scheduling",
    scope: "both",
    workload: "background_workers",
    requirement:
      "Durable job execution separate from the request path, with retries, idempotency and observable failure. Atlas deliberately has no autonomous scheduler today.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: ["No scheduled workload is authorised, so demand is unmeasured rather than zero."],
  },
  {
    id: "secrets",
    area: "Secrets management",
    scope: "both",
    workload: "api_surface",
    requirement:
      "Encrypted secret storage with per-environment scoping, rotation and no secret ever reaching a client bundle. Self-hosting adds custody of the encryption root itself.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: [],
  },
  {
    id: "backups",
    area: "Backups",
    scope: "both",
    workload: "ordinary_hosting",
    requirement: "Scheduled, encrypted, off-host database and object backups with retention.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "routine",
    unknowns: ["Current retention window is not independently verified by Atlas."],
  },
  {
    id: "restore",
    area: "Restore verification",
    scope: "both",
    workload: "ordinary_hosting",
    requirement:
      "Periodic proven restore into a scratch environment. An unverified backup is a typed absence of recovery, not a recovery capability.",
    ownershipToday: "unresolved",
    difficulty: "substantial",
    unknowns: ["No restore rehearsal has been observed or recorded by Atlas."],
  },
  {
    id: "network",
    area: "Network / ingress",
    scope: "both",
    workload: "api_surface",
    requirement: "Public ingress, egress control, rate handling at the edge and isolation between environments.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: [],
  },
  {
    id: "tls",
    area: "TLS",
    scope: "both",
    workload: "api_surface",
    requirement: "Certificate issuance, renewal and termination for every hostname, including custom domains.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "routine",
    unknowns: [],
  },
  {
    id: "dns",
    area: "DNS",
    scope: "both",
    workload: "ordinary_hosting",
    requirement: "Authoritative records for each product hostname, with control of the registrar account.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "routine",
    unknowns: ["Registrar account custody for each product hostname is not enumerated here."],
  },
  {
    id: "auth",
    area: "Authentication",
    scope: "both",
    workload: "api_surface",
    requirement:
      "Identity issuance, session handling, social providers and token verification. Self-hosting means owning credential storage and its breach consequences.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: ["Bounded products have no independent auth surface; separation is unresolved."],
  },
  {
    id: "authorization",
    area: "Authorization",
    scope: "both",
    workload: "api_surface",
    requirement:
      "Role storage separate from profiles, row-level policies and server-side checks. This is Atlas-canonical and does not travel to a product on extraction.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: [],
  },
  {
    id: "observability",
    area: "Observability",
    scope: "both",
    workload: "api_surface",
    requirement: "A place where health, failure and behaviour can actually be seen, not merely emitted.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: ["Atlas has no independent observability stack of its own."],
  },
  {
    id: "logs",
    area: "Logs",
    scope: "both",
    workload: "api_surface",
    requirement: "Structured server and function logs with retention, search and redaction of secrets and PII.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "routine",
    unknowns: ["Retention period is platform-defined and not independently controlled."],
  },
  {
    id: "metrics",
    area: "Metrics",
    scope: "both",
    workload: "api_surface",
    requirement: "Request rate, latency, error rate and saturation, collected and alertable.",
    ownershipToday: "unresolved",
    difficulty: "substantial",
    unknowns: ["No metrics pipeline is owned by Atlas today."],
  },
  {
    id: "traces",
    area: "Traces",
    scope: "both",
    workload: "api_surface",
    requirement: "Request-scoped tracing across server functions and the database, to attribute latency.",
    ownershipToday: "unresolved",
    difficulty: "specialist",
    unknowns: ["No tracing is implemented; this is an absence, not a gap being filled."],
  },
  {
    id: "pipeline",
    area: "Build / deployment pipeline",
    scope: "both",
    workload: "ordinary_hosting",
    requirement:
      "Reproducible build, typecheck, test gates and a controlled deploy step. Self-hosting means owning runners and their credentials.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: [],
  },
  {
    id: "custody",
    area: "Source custody",
    scope: "both",
    workload: "ordinary_hosting",
    requirement:
      "A durable, verified copy of source separate from the editing surface, with the relationship between surfaces proven rather than assumed.",
    ownershipToday: "unresolved",
    difficulty: "substantial",
    unknowns: ["The repository/Lovable surface relationship remains a typed unknown gap."],
  },
  {
    id: "receipts",
    area: "Receipts and provenance",
    scope: "atlas_substrate",
    workload: "ordinary_hosting",
    requirement:
      "Append-only decision and provenance records that survive a hosting change untouched. Atlas-canonical; it is the thing a migration must not break.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: [],
  },
  {
    id: "rollback",
    area: "Rollback",
    scope: "both",
    workload: "ordinary_hosting",
    requirement: "The ability to return to a previous known-good release quickly, including schema changes.",
    ownershipToday: "atlas_managed_platform",
    difficulty: "substantial",
    unknowns: ["Schema rollback is not automatic and has no rehearsed procedure."],
  },
  {
    id: "dr",
    area: "Disaster recovery",
    scope: "both",
    workload: "ordinary_hosting",
    requirement: "A written, rehearsed procedure for total loss of the primary environment.",
    ownershipToday: "unresolved",
    difficulty: "specialist",
    unknowns: ["No DR procedure exists or has been rehearsed."],
  },
  {
    id: "rpo",
    area: "RPO (recovery point objective)",
    scope: "both",
    workload: "ordinary_hosting",
    requirement: "A stated tolerance for data loss, which then determines backup frequency.",
    ownershipToday: "unresolved",
    difficulty: "routine",
    unknowns: ["No RPO has been stated. Unstated is not zero."],
  },
  {
    id: "rto",
    area: "RTO (recovery time objective)",
    scope: "both",
    workload: "ordinary_hosting",
    requirement: "A stated tolerance for downtime, which then determines standby architecture.",
    ownershipToday: "unresolved",
    difficulty: "routine",
    unknowns: ["No RTO has been stated. Unstated is not zero."],
  },
  {
    id: "dev_vs_prod",
    area: "Development vs production ownership",
    scope: "both",
    workload: "ordinary_hosting",
    requirement:
      "Separate environments with separate data, secrets and permissions, and an explicit owner for each. Today preview and published surfaces share one backend instance, so this separation is partial.",
    ownershipToday: "unresolved",
    difficulty: "substantial",
    unknowns: ["Per-product production ownership is undecided for every bounded product."],
  },
] as const;

export interface ScopeAssessment {
  scope: "Atlas substrate" | "Bounded products";
  summary: string;
  hardest: string[];
}

export const SCOPE_ASSESSMENTS: readonly ScopeAssessment[] = [
  {
    scope: "Atlas substrate",
    summary:
      "Atlas is ordinary hosting plus a database, an auth surface and a small API surface. Nothing in the substrate requires accelerators, because inference is reached through a managed gateway rather than operated. Self-hosting is technically feasible and mainly a question of who carries database, auth, secret and recovery custody.",
    hardest: ["database", "auth", "authorization", "restore", "dr"],
  },
  {
    scope: "Bounded products",
    summary:
      "No bounded product owns an independent database, auth surface or deployment today. Self-hosting a product therefore begins with separation, not with servers: until a product owns its own data and identity, moving its hosting only relocates an Atlas dependency.",
    hardest: ["database", "auth", "dev_vs_prod", "custody"],
  },
] as const;

export const SELF_HOSTING_NO_CLAIMS: readonly string[] = [
  "This is an assessment. Nothing was provisioned, migrated, deployed or purchased.",
  "No vendor, product or provider is named or recommended.",
  "No cost figure is given, because none was measured.",
  "Feasibility is never permission; a move requires an explicit human decision.",
  "Areas with no owner are recorded as unresolved rather than assigned by inference.",
  "Model inference and model training are assessed separately and neither is implied by ordinary hosting.",
];

export function areasByOwnership(owner: OwnershipToday): HostingArea[] {
  return HOSTING_AREAS.filter((a) => a.ownershipToday === owner);
}

/** Areas carrying at least one typed unknown. */
export function areasWithUnknowns(): HostingArea[] {
  return HOSTING_AREAS.filter((a) => a.unknowns.length > 0);
}
