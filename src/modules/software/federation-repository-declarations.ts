// Repository-backed federation identities observed after the original account map.
//
// These declarations extend ProductFederationContract/v0. They do not create
// runtime seams, transfer product truth to Atlas, or infer implementation from
// repository existence.

import {
  PRODUCT_FEDERATION_CONTRACT,
  type ProductFederationDeclaration,
} from "@/contracts/product-federation/v0";
import { DEFAULT_FEDERATION_AUTHORITY } from "./federation-boundaries";
import { k, u } from "./types";

const observed = (source: string) => ({ source, confidence: "observed" as const });
const declared = (source: string) => ({ source, confidence: "declared" as const });

export const REPOSITORY_FEDERATION_DECLARATIONS: readonly ProductFederationDeclaration[] = [
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "skills-foundry",
    displayName: "Skills Foundry",
    lovableProjectId: u("never-existed", "No Lovable project identity is declared."),
    classification: "research_programme",
    embodimentState: "standalone_only",
    canonicalTruthOwner: "product",
    truthOwnerNote: k(
      "Skills Foundry owns reusable procedure, validation, packaging and release truth; source systems remain authoritative for harvested doctrine and target systems own activation.",
      observed("hometradescompany-director/skills-foundry README.md"),
    ),
    standalone: {
      state: "implemented",
      entry: k(
        "https://github.com/hometradescompany-director/skills-foundry",
        observed("GitHub repository listing 2026-09-19"),
      ),
      contract: k(
        "PinataGenerativeMechanic/v0 + authored skill package contracts",
        observed("skills-foundry README.md"),
      ),
      evidence: [
        { source: "hometradescompany-director/skills-foundry README.md", kind: "doc" },
      ],
      note: "Repository-backed viewer and skill-production system; activation projections are explicitly non-authoritative.",
    },
    atlasMount: {
      state: "unavailable",
      entry: u("never-existed", "No Atlas runtime mount has been evidenced."),
      contract: u("not-yet-declared"),
      evidence: [],
      note: "Atlas may be a source or target profile; that does not make the Foundry an Atlas subsystem.",
    },
    capabilitiesOffered: [
      { verb: "read", scope: "skills.releases", note: "Versioned, hashed procedure packages." },
    ],
    capabilitiesConsumed: [
      { verb: "read", scope: "doctrine.evidence", note: "Harvest input only; never source ownership." },
    ],
    sharedServicesConsumed: [],
    authority: DEFAULT_FEDERATION_AUTHORITY,
    provenance: {
      attribution: k(
        "Every harvested skill retains source-system evidence and lineage.",
        observed("skills-foundry README.md"),
      ),
      pseudonymousOnly: true,
      supersedes: [
        "Hub Architecture Creator was the predecessor identity; its lineage is retained rather than silently replaced.",
      ],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: k(
      "Repository describes structural, behavioural, tooling and pressure-test commands; current run status was not inspected in this declaration.",
      observed("skills-foundry README.md"),
    ),
    compatibility: k(
      "Target profiles declared for Atlas, HTC Hub, Harmony Hub and generic agent runtimes.",
      observed("skills-foundry README.md"),
    ),
    releaseStatus: "internal",
    lineage: ["Hub Architecture Creator"],
    uncertainty: [
      "No Atlas runtime transport or activation authority is declared.",
      "README repository-status wording predates the observed GitHub connection and is preserved as stale rendered documentation.",
    ],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "trade-hubs",
    displayName: "Trade Hubs",
    lovableProjectId: u("never-existed", "No Lovable project identity is declared."),
    classification: "domain_hub",
    embodimentState: "declared_planned",
    canonicalTruthOwner: "product",
    truthOwnerNote: k(
      "Trade Hubs will own trade-domain workflow truth; Atlas owns only federation identity, evidence and interoperability.",
      declared("steward campaign decision 2026-09-13"),
    ),
    standalone: {
      state: "unavailable",
      entry: k(
        "https://github.com/hometradescompany-director/trade-hubs",
        observed("GitHub repository listing 2026-09-19"),
      ),
      contract: u("not-yet-declared"),
      evidence: [{ source: "https://github.com/hometradescompany-director/trade-hubs/commit/04239c88d2d68945709a4a0c232c37b7e34423c0 (metadata/source inventory supplied in project discussion, 2026-11-14 Australia/Brisbane)", kind: "doc" }],
      note: "Main source inventory is nonempty. Open PR #6 contains an executable GST quote calculator; that PR is not main. Issue #5 preserves main as canonical and forbids direct git-sync of the unrelated Lovable shell. Existing embodiment/edge standing is unchanged; repository evidence does not establish deployment or transport.",
    },
    atlasMount: {
      state: "unavailable",
      entry: u("never-existed"),
      contract: u("not-yet-declared"),
      evidence: [],
      note: "No Atlas mount or transport exists.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: DEFAULT_FEDERATION_AUTHORITY,
    provenance: {
      attribution: k("Repository custody observed; product shape remains a steward declaration.", observed("GitHub repository listing 2026-09-19")),
      pseudonymousOnly: true,
      supersedes: ["Historical observation attributed to GitHub repository listing 2026-09-19: repository exists but is empty; custody shell only. Superseded for current repository-content evidence by the pinned 2026-11-14 census; no runtime promotion."],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: u("status-unknown", "Current runtime health was not examined by the metadata/source census."),
    compatibility: u("not-yet-declared"),
    releaseStatus: "not_released",
    lineage: ["Campaign I — ATLAS / virtual production"],
    uncertainty: ["Repository is nonempty at the pinned main revision. CI execution, deployment, authentication, tenant enforcement and live transport remain not_examined; existing release and edge standing is not promoted."],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "property-hubs",
    displayName: "Property Hubs",
    lovableProjectId: u("never-existed", "No Lovable project identity is declared."),
    classification: "domain_hub",
    embodimentState: "declared_planned",
    canonicalTruthOwner: "product",
    truthOwnerNote: k(
      "Property Hubs will own property-domain truth; Atlas owns only federation identity, evidence and interoperability.",
      declared("steward campaign decision 2026-09-13"),
    ),
    standalone: {
      state: "unavailable",
      entry: k(
        "https://github.com/hometradescompany-director/property-hubs",
        observed("GitHub repository listing 2026-09-19"),
      ),
      contract: u("not-yet-declared"),
      evidence: [{ source: "https://github.com/hometradescompany-director/property-hubs/commit/d3cc0e316ae1a4d14b1571a10db51cb2b84d630e (metadata/source inventory supplied in project discussion, 2026-11-14 Australia/Brisbane)", kind: "doc" }],
      note: "Main source inventory includes src/test/site and documented executable lifecycle/passport slices; their tests were not rerun in this census. Existing embodiment/edge standing is unchanged; repository evidence does not establish deployment or transport.",
    },
    atlasMount: {
      state: "unavailable",
      entry: u("never-existed"),
      contract: u("not-yet-declared"),
      evidence: [],
      note: "No Atlas mount or transport exists.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: DEFAULT_FEDERATION_AUTHORITY,
    provenance: {
      attribution: k("Repository custody observed; product shape remains a steward declaration.", observed("GitHub repository listing 2026-09-19")),
      pseudonymousOnly: true,
      supersedes: ["Historical observation attributed to GitHub repository listing 2026-09-19: repository exists but is empty; custody shell only. Superseded for current repository-content evidence by the pinned 2026-11-14 census; no runtime promotion."],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: u("status-unknown", "Current runtime health was not examined by the metadata/source census."),
    compatibility: u("not-yet-declared"),
    releaseStatus: "not_released",
    lineage: ["Campaign I — ATLAS / virtual production"],
    uncertainty: ["Repository is nonempty at the pinned main revision. CI execution, deployment, authentication, tenant enforcement and live transport remain not_examined; existing release and edge standing is not promoted."],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "swarm-home-hub",
    displayName: "Swarm Home Hub",
    lovableProjectId: u("never-existed", "No Lovable project identity is declared."),
    classification: "operator_tool",
    embodimentState: "standalone_only",
    canonicalTruthOwner: "product",
    truthOwnerNote: k(
      "Swarm Home Hub owns residence lifecycle, habitat capacity, rest/readiness state and ready-handoff truth. Atlas owns only its federation declaration, opaque identity mapping, authority decision seam and accepted event custody.",
      observed("hometradescompany-director/Swarm-Home-Hub README.md"),
    ),
    standalone: {
      state: "implemented",
      entry: k(
        "https://github.com/hometradescompany-director/Swarm-Home-Hub",
        observed("GitHub repository inspection 2026-09-20"),
      ),
      contract: k(
        "SwarmAtlasFederation/v1",
        observed("hometradescompany-director/Swarm-Home-Hub src/integrations/atlas/federation.ts"),
      ),
      evidence: [
        { source: "hometradescompany-director/Swarm-Home-Hub README.md", kind: "doc" },
        { source: "hometradescompany-director/Swarm-Home-Hub src/integrations/atlas/http-gateway.ts", kind: "code" },
      ],
      note: "Independent residence/readiness product boundary. Atlas supplies narrow identity and authority services; Swarm keeps local habitat and lifecycle policy.",
    },
    atlasMount: {
      state: "unavailable",
      entry: u("never-existed", "Council/Model Commons may project Swarm topology, but no Swarm runtime is mounted inside Atlas."),
      contract: u("never-existed", "Projection is not a product mount."),
      evidence: [],
      note: "The connected edge is federation, not shared runtime or shared storage.",
    },
    capabilitiesOffered: [
      { verb: "read", scope: "residence.ready_handoff", note: "Product-owned readiness projection." },
      { verb: "observe", scope: "residence.events", note: "Product-owned lifecycle events can be replayed through atlas-event/v1 from the journal-derived outbox." },
      { verb: "propose", scope: "work.atlas_handoff", note: "atlas-swarm-handoff/v1 ingress (Swarm PR #416, POST /swarm-home/events). Authentication admits the edge only; Swarm admission/policy decides the work. Edge state: implemented in both repositories, not deployed." },
    ],
    capabilitiesConsumed: [
      { verb: "observe", scope: "entity_map", note: "Resolve-or-create opaque agent identity mappings." },
      { verb: "read", scope: "authority.swarm.residence", note: "Ask Atlas whether an opaque mapped identity is currently enabled for the residence authority question." },
      { verb: "observe", scope: "event[swarm.work.result]", note: "Gateway client swarm-home-hub holds observe:event narrowed to swarm.work.result only (90-day grant). Result evidence, never a command." },
    ],
    sharedServicesConsumed: ["Atlas Gateway"],
    authority: DEFAULT_FEDERATION_AUTHORITY,
    provenance: {
      attribution: k(
        "Swarm residence events remain product-owned; Atlas decisions and future event custody retain their own request/event identities.",
        observed("Metropolis Wire v1 2026-09-20"),
      ),
      pseudonymousOnly: true,
      supersedes: [
        "2026-09-19 repository declaration that left Swarm purpose, truth ownership and Atlas relationship unresolved.",
      ],
    },
    eventHandoff: {
      contracts: ["atlas-event/v1"],
      direction: "outbound",
      idempotency: k(
        "Stable Atlas UUID deterministically derived from each product-owned Swarm event identity; replay is safe against Atlas's existing event dedup boundary.",
        observed("Swarm Home Hub PR #97 merged as b8d097eff93bd31fedb13b428d88afcae8d5d420"),
      ),
    },
    health: k(
      "Repository-implemented identity/authority adapter plus journal-derived atlas-event/v1 publisher; runtime deployment, durable host adapters and token configuration are not asserted by this declaration.",
      observed("Metropolis Wire v1 repository implementation 2026-09-20"),
    ),
    compatibility: k(
      "SwarmAtlasFederation/v1 composes atlas-entity/v1, atlas-authority/v1 and retry-safe atlas-event/v1 delivery without shared storage or authority transfer.",
      observed("Metropolis Wire v1 repository implementation 2026-09-20"),
    ),
    releaseStatus: "internal",
    lineage: ["Order 666 (steward codename, 2026-09-19)"],
    uncertainty: [
      "Atlas evidence receipt retrieval is not yet exposed as a dedicated transport.",
      "Repository delivery semantics are implemented and CI-verified, but production durability still depends on the host supplying durable EventJournal and AtlasDeliveryLedger adapters.",
      "No production gateway token or deployment pairing is asserted by repository wiring alone.",
      "Control plane: Lovable project \"Swarm Hub Control\" (intended host swarm-hub-control.lovable.app, edge state: declared) is the administrative face for Swarm registry/credential administration. It is a projection over this declaration and the Atlas Gateway — not a second registry, not a work transport, and not an issuer of Atlas gateway tokens. Atlas Gateway remains the sole issuer of the swarm-home-hub result credential. See docs/integration/atlas-swarm-handoff-v1.md.",
    ],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "saas-admin-template",
    displayName: "SaaS Admin Template (Cloudflare seed)",
    lovableProjectId: u("never-existed", "No Lovable project identity is declared; this was built and deployed on Cloudflare, outside the Lovable workspace."),
    classification: "prototype_lineage",
    embodimentState: "prototype",
    canonicalTruthOwner: "unresolved",
    truthOwnerNote: u(
      "not-yet-declared",
      "What is this deployment for, and does its admin-db hold anything that another product already owns?",
    ),
    standalone: {
      state: "implemented",
      entry: k(
        "https://github.com/hometradescompany-director/saas-admin-template (deployed to https://saas-admin-template.hometradescompany.workers.dev)",
        observed("Cloudflare build log supplied by the steward, build started 2026-12-14T22:22:14Z"),
      ),
      contract: u("not-yet-declared"),
      evidence: [
        {
          source:
            "Cloudflare build log 2026-12-14T22:22:14Z–22:23:16Z (steward upload 2026-12-16): seeded from github.com/cloudflare/templates, pushed to hometradescompany-director/saas-admin-template, Astro build and deploy completed, version a2f6eb2b-80b3-46bb-9d45-2e0ff0b5fb8a",
          kind: "doc",
        },
      ],
      note: "A single dated provider log is the only evidence. It shows one successful build and deploy of an unmodified Cloudflare seed template; it is not a live health reading and the address was not contacted.",
    },
    atlasMount: {
      state: "unavailable",
      entry: u("never-existed", "No Atlas mount, transport or contract exists."),
      contract: u("never-existed"),
      evidence: [],
      note: "Recorded as an observation only. Existing on the same GitHub and Cloudflare accounts is not a federation edge.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: DEFAULT_FEDERATION_AUTHORITY,
    provenance: {
      attribution: k(
        "Identity, address and bindings are taken from the provider's own build log, not from repository inspection.",
        observed("Cloudflare build log 2026-12-14"),
      ),
      pseudonymousOnly: true,
      supersedes: [],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: u(
      "status-unknown",
      "The 2026-12-14 log records a completed deploy; whether the worker is still deployed or responding has not been examined.",
    ),
    compatibility: u("not-yet-declared"),
    releaseStatus: "unknown",
    lineage: ["cloudflare/templates (saas-admin-template seed)"],
    uncertainty: [
      "Purpose and steward intent are not declared; the entry exists so the deployment is visible, not because it is a product.",
      "The log shows a D1 database (admin-db) and a customer workflow binding; whether they hold any data is unknown, and nothing here authorises Atlas to read them.",
      "The log shows the public workers.dev address and preview addresses enabled by default; whether that exposure is intended is undecided.",
      "Repository contents, CI, authentication and current deployment state were not inspected.",
    ],
  }
];
