// Software Hub — Product Federation Registry (account-level topology).
//
// This is an EXTENSION of the Software Hub, not a second software registry.
// The Software Hub already owns products, repositories, modules and relations
// inside this repository. What it did not own is the ACCOUNT-LEVEL question:
// which Lovable project is which software identity, in which embodiment, with
// which truth owner and which Atlas seam.
//
//   Owns:      the declaration of software identities, embodiments and edges.
//   Knows:     project identity, declared source of truth, mounts/contracts,
//              edge state, lineage and the evidence for each claim.
//   Emits:     nothing in v0. Read-mostly declarative data; no runtime writes.
//   Maintains: identity -> standalone embodiment -> Atlas mount -> contract
//              -> truth owner -> lineage/provenance.
//
// Nothing here creates a table, grants a permission or asserts a live seam
// that the repository cannot evidence.

import {
  PRODUCT_FEDERATION_CONTRACT,
  RELATED_CONTRACTS,
  validateFederationSet,
  type FederationViolation,
  type ProductFederationDeclaration,
} from "@/contracts/product-federation/v0";
import { LIBRARY_MANIFEST_IDENTITY } from "./library-manifest";
import { DEFAULT_FEDERATION_AUTHORITY } from "./federation-boundaries";
import { REPOSITORY_FEDERATION_DECLARATIONS } from "./federation-repository-declarations";
import { k, u } from "./types";

const NO_AUTHORITY = DEFAULT_FEDERATION_AUTHORITY;


const src = (source: string) => ({ source, confidence: "observed" as const });
const decl = (source: string) => ({ source, confidence: "declared" as const });

export const FEDERATION_REGISTRY: readonly ProductFederationDeclaration[] = [
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "atlas",
    displayName: "Atlas Project",
    lovableProjectId: k("d387b620-9214-499c-9e87-1890a12131ad", decl("workspace topology")),
    classification: "federation_host",
    embodimentState: "nested_only",
    canonicalTruthOwner: "atlas",
    truthOwnerNote: k(
      "Atlas owns identity, events, relationships, evidence and stewardship for itself and for the account-level topology only.",
      decl("mem/doctrine/four-layers.md"),
    ),
    standalone: {
      state: "implemented",
      entry: k("this repository (Lovable slug: onsite-hero-app)", src("package.json")),
      contract: k("n/a — Atlas is the host", decl("architecture intent")),
      evidence: [{ source: "src/routes/__root.tsx", kind: "code" }],
      note: "The Lovable slug onsite-hero-app is historical lineage, not evidence that Atlas is HomeFlow or HTC.",
    },
    atlasMount: {
      state: "implemented",
      entry: k("/more/software/federation", src("src/routes/_app.more.software.federation.tsx")),
      contract: k(PRODUCT_FEDERATION_CONTRACT, src("src/contracts/product-federation/v0/index.ts")),
      evidence: [{ source: "src/modules/software/federation.ts", kind: "code" }],
    },
    capabilitiesOffered: [
      { verb: "host", scope: "identity.principal" },
      { verb: "host", scope: "storage.namespaced" },
      { verb: "host", scope: "provenance.record" },
    ],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k("Every declaration carries a repo-path evidence reference.", decl("this file")),
      pseudonymousOnly: true,
      supersedes: [
        "Lovable project description still frames Atlas as an HTC CRM; that metadata is stale.",
      ],
    },
    eventHandoff: {
      contracts: [RELATED_CONTRACTS.atlasEntity, RELATED_CONTRACTS.atlasEvent],
      direction: "bidirectional",
      idempotency: k("dedup_key on system_events", src("src/modules/integration/homeflow/inbound.server.ts")),
    },
    health: k("Preview live; production not published.", src("project URLs")),
    compatibility: k("Contracts v1 stable; ProductFederationContract/v0 new in this pass.", decl("this pass")),
    releaseStatus: "preview",
    lineage: ["onsite-hero-app (HTC CRM origin)"],
    uncertainty: [
      "HTC runtime remains partly fused inside Atlas; extraction is not authorised yet.",
    ],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "homeflow",
    displayName: "Home Flow AI",
    lovableProjectId: k("bf557339-512f-4d4a-bd60-035578465ed6", decl("workspace topology")),
    classification: "deep_product_holon",
    embodimentState: "dual_embodiment",
    canonicalTruthOwner: "product",
    truthOwnerNote: k(
      "HomeFlow owns its spatial/redesign domain truth. Atlas holds only pseudonymous entity maps and ingested events.",
      src("mem/features/atlas-homeflow-integration.md"),
    ),
    standalone: {
      state: "implemented",
      entry: k(
        "https://github.com/hometradescompany-director/homeflow (Lovable project bf557339; separate repository and release cycle)",
        decl("workspace topology + user-declared repository, 2026-09-09"),
      ),
      contract: k("homeflow-boundary/v1 (consumer side)", src("src/contracts/homeflow-boundary/v1/index.ts")),
      evidence: [
        { source: "src/contracts/homeflow-boundary/v1/index.ts", kind: "code" },
        { source: "https://github.com/hometradescompany-director/homeflow/commit/00a08971e3944c49f7476cd399c35ac1d1aae2f1 (repository/main metadata supplied in project discussion, 2026-11-14 Australia/Brisbane)", kind: "doc" },
      ],
      note: "HomeFlow's own repository is declared by its steward. Atlas records the reference only; it neither hosts nor owns that repository.",
    },

    atlasMount: {
      state: "tested",
      entry: k("/more/homeflow-integration and /api/public/v1/integrations/homeflow/events", src("src/routes")),
      contract: k("atlas-entity/v1 + atlas-event/v1 + homeflow-boundary/v1", src("src/modules/integration/homeflow/envelope.ts")),
      evidence: [
        { source: "src/contracts/homeflow-boundary/__tests__/conformance.test.ts", kind: "test" },
        { source: "src/modules/integration/homeflow/__tests__/e2e-round-trip.test.ts", kind: "test" },
        { source: "docs/integration/homeflow-phase-2-reconciliation-2026-08-28.md", kind: "doc" },
        { source: "src/contracts/product-federation/__tests__/homeflow-seam-e2e.test.ts", kind: "test" },
      ],
      note: "Remote sync stays gated on conformance; a blocked or absent host is a valid state.",
    },
    capabilitiesOffered: [{ verb: "observe", scope: "event.homeflow" }],
    capabilitiesConsumed: [
      { verb: "read", scope: "knowledge.feng_shui" },
      { verb: "observe", scope: "entity_map" },
      { verb: "observe", scope: "event" },
      { verb: "observe", scope: "knowledge.feng_shui" },
    ],
    sharedServicesConsumed: ["Atlas gateway", "entity registration", "event ingest"],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k(
        "Consumer owns event identity; Atlas records dedup_key, occurred_at and source_sequence without reordering.",
        src("mem/features/atlas-homeflow-integration.md"),
      ),
      pseudonymousOnly: true,
      supersedes: [
        "Earlier Software Hub attribution treated onsite-hero-app as the HomeFlow product repository; that claim is unresolved and preserved as history, not as current truth.",
      ],
    },
    eventHandoff: {
      contracts: [RELATED_CONTRACTS.atlasEntity, RELATED_CONTRACTS.atlasEvent],
      direction: "bidirectional",
      idempotency: k("stable consumer UUID scoped per client", src("mem/features/atlas-homeflow-integration.md")),
    },
    health: k("Boundary suite green; delivery inert until secrets configured.", src("test runs")),
    compatibility: k("Pinned to Atlas v1; drift blocks sync and falls back offline.", src("src/contracts/homeflow-boundary/v1/remote-sync.ts")),
    releaseStatus: "internal",
    lineage: [],
    uncertainty: [
      "Repository existence and pinned main head are observed in the supplied 2026-11-14 census; the bf557339 Lovable association remains steward-declared, not a verified automatic GitHub binding. Source content is not_examined; one README request did not resolve. Historical 2026-09-09 pairing declaration and obs.repo-attribution are retained: onsite-hero-app is Atlas lineage, NOT HomeFlow.",
      "No production gateway token is issued. The seam is proven end to end with ephemeral scoped test credentials only (src/contracts/product-federation/__tests__/homeflow-seam-e2e.test.ts).",
    ],

  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "alice-chess",
    displayName: "Alice's Chess Companion",
    lovableProjectId: k("f25ea24a-abe5-4aa1-8f38-e6e9718dbda6", decl("workspace topology")),
    classification: "deep_product_holon",
    embodimentState: "standalone_only",
    canonicalTruthOwner: "product",
    truthOwnerNote: k("Alice Chess owns its rules, state and product decisions entirely.", src("src/contracts/atlas-host-contract.v1.ts")),
    standalone: {
      state: "implemented",
      entry: k("Lovable project f25ea24a (published standalone product)", decl("workspace topology")),
      contract: k(RELATED_CONTRACTS.atlasHost, src("src/contracts/atlas-host-contract.v1.ts")),
      evidence: [{ source: "src/contracts/atlas-host-contract.v1.ts", kind: "code" }],
    },
    atlasMount: {
      state: "declared",
      entry: u("not-yet-declared", "Which Atlas route would mount Alice Chess, if any?"),
      contract: k(RELATED_CONTRACTS.atlasHost, src("src/contracts/atlas-host-contract.v1.ts")),
      evidence: [{ source: "src/contracts/atlas-host-contract.v1.ts", kind: "code" }],
      note: "The guest seam exists as a contract with a standalone fallback; no Atlas-side host implementation is wired.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [
      { verb: "host", scope: "identity.principal" },
      { verb: "host", scope: "storage.namespaced" },
      { verb: "host", scope: "provenance.record" },
    ],
    sharedServicesConsumed: ["Atlas identity", "Atlas namespaced storage", "Atlas provenance"],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k("Guest writes its own vocabulary; Atlas stores without interpreting.", src("src/contracts/atlas-host-contract.v1.ts")),
      pseudonymousOnly: true,
      supersedes: [],
    },
    eventHandoff: { contracts: [RELATED_CONTRACTS.atlasHost], direction: "outbound", idempotency: u("not-yet-declared") },
    health: k("Contract compiles with a standalone fallback; unexercised at runtime.", src("repository inspection")),
    compatibility: k("AtlasHostContract/v1 unchanged by this pass.", decl("this pass")),
    releaseStatus: "published",
    lineage: [],
    uncertainty: ["No evidence that Alice Chess calls the host resolver in production."],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "world-weaver",
    displayName: "World Weaver / Forge",
    lovableProjectId: k("995593f6-bb03-4373-a951-10f637970a0d", decl("workspace topology")),
    classification: "deep_product_holon",
    embodimentState: "standalone_only",
    canonicalTruthOwner: "product",
    truthOwnerNote: k("Narrative/worldbuilding truth stays with the product.", decl("workspace topology")),
    standalone: {
      state: "implemented",
      entry: k("https://github.com/hometradescompany-director/media-forge (Lovable project 995593f6)", src("media-forge README.md")),
      contract: k("ForgeMediaHandoff/v1", src("src/contracts/forge-media-handoff/v1/index.ts")),
      evidence: [
        { source: "hometradescompany-director/media-forge README.md", kind: "doc" },
        { source: "docs/integration/forge-media-handoff-2026-09-08.md", kind: "doc" },
      ],
    },
    atlasMount: {
      state: "declared",
      entry: u(
        "not-yet-declared",
        "No Atlas receiving endpoint exists; a mount route would only follow an authorised transport.",
      ),
      contract: k("ForgeMediaHandoff/v1", src("src/contracts/forge-media-handoff/v1/index.ts")),
      evidence: [
        { source: "src/contracts/forge-media-handoff/v1/index.ts", kind: "code" },
        { source: "src/contracts/forge-media-handoff/__tests__/contract.test.ts", kind: "test" },
        { source: "docs/integration/world-weaver-federation-declaration-2026-09-14.md", kind: "doc" },
      ],
      note:
        "Declared only. The evidence envelope exists in Atlas and the producer capability is observed in the separate product; no endpoint, webhook, token or transport has been built, so the edge is not implemented and not tested.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k(
        "Opaque artifact references and typed standing only; no raw media, prompt text or PII crosses.",
        src("src/contracts/forge-media-handoff/v1/index.ts"),
      ),
      pseudonymousOnly: true,
      supersedes: [
        "Superseded 2026-09-14: the earlier claim that no seam of any kind exists. The ForgeMediaHandoff/v1 contract is present in Atlas; the transport still is not.",
      ],
    },
    eventHandoff: {
      contracts: ["ForgeMediaHandoff/v1", "ForgeProviderObservation/v1"],
      direction: "inbound",
      idempotency: u("not-yet-declared", "Idempotency is undefined until a transport exists."),
    },
    health: u("status-unknown", "No transport exists, so no health can be observed."),
    compatibility: k(
      "ForgeMediaHandoff/v1 remains unchanged; ForgeProviderObservation/v1 adds bounded provider/model lifecycle and service-health evidence without media, prompts, PII, credentials or authority.",
      src("src/contracts/forge-media-handoff/__tests__/contract.test.ts"),
    ),
    releaseStatus: "unknown",
    lineage: ["Media Forge", "The Forge", "MindForge"],
    uncertainty: [
      "Federation is declared only; no endpoint, token or runtime transport exists in this repository.",
      "The media-forge repository is observed; Forge-side runtime behaviour was not independently re-tested in this pass.",
      "The neural-forge-scape sender was merged to main by PR #1 (2026-11-27, with planning PR #2); merged source, CI and a published project do not prove an authenticated runtime roundtrip. The Lovable-managed project had not synchronised that merge at last report.",
      "Campaign-identity membership (ALICE) is a steward declaration and changes no truth ownership.",
    ],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "founders-compass",
    displayName: "Founder's Compass",
    lovableProjectId: k("2429f7fa-3f0f-40b1-89d1-365074876afa", decl("workspace topology")),
    classification: "operator_tool",
    embodimentState: "standalone_only",
    canonicalTruthOwner: "product",
    truthOwnerNote: k("Intentionally separate founder cockpit; not a second Atlas hub.", decl("project knowledge")),
    standalone: {
      state: "implemented",
      entry: k("Lovable project 2429f7fa", decl("workspace topology")),
      contract: u(
        "not-yet-declared",
        "Consumer-side adoption of AtlasSnapshotAdapter/v1 has not been evidenced inside project 2429f7fa.",
      ),
      evidence: [{ source: "workspace topology (project exists)", kind: "human" }],
    },
    atlasMount: {
      // Host side only: the producer and its conformance suite exist here. No
      // consumer has been observed reading a snapshot, so the edge stays below
      // "tested".
      state: "implemented",
      entry: k("generateAtlasSnapshot() — host-side producer, no route, no mutation path", src("src/contracts/atlas-snapshot-adapter/v1/host.ts")),
      contract: k("AtlasSnapshotAdapter/v1", src("src/contracts/atlas-snapshot-adapter/v1/index.ts")),
      evidence: [
        { source: "src/contracts/atlas-snapshot-adapter/v1/index.ts", kind: "code" },
        { source: "src/contracts/atlas-snapshot-adapter/__tests__/conformance.test.ts", kind: "test" },
      ],
      note: "Read-only bounded projection: declared scopes only, fail-closed on undeclared scope, deterministic hash, expiry, grantsAuthority false.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [{ verb: "read", scope: "snapshot.bounded" }],
    sharedServicesConsumed: [],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k(
        "Every snapshot section names its canonical truth owner and repo-path provenance; absences are typed.",
        src("src/contracts/atlas-snapshot-adapter/v1/host.ts"),
      ),
      pseudonymousOnly: true,
      supersedes: ["Earlier record stated AtlasSnapshotAdapter/v1 was unwritten; the host side now exists."],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: u("cannot-locate"),
    compatibility: k("Snapshot scope vocabulary v1: federation.topology, federation.edge_health, federation.open_uncertainty.", src("src/contracts/atlas-snapshot-adapter/v1/index.ts")),
    releaseStatus: "unknown",
    lineage: [],
    uncertainty: [
      "No Founder's Compass consumer has been observed reading a snapshot; the edge is host-side implemented, not tested end to end.",
      "Snapshot transport (how a snapshot reaches project 2429f7fa) is undeclared.",
    ],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "reaction-canvas",
    displayName: "Reaction Canvas",
    lovableProjectId: k("c649fc5e-deaf-457e-9240-ab0f3befe210", decl("workspace topology")),
    classification: "operator_tool",
    embodimentState: "standalone_only",
    canonicalTruthOwner: "product",
    truthOwnerNote: k("Standalone media/provenance partner tool; not Atlas core.", decl("project knowledge")),
    standalone: {
      state: "implemented",
      entry: k("Lovable project c649fc5e", decl("workspace topology")),
      contract: u("not-yet-declared"),
      evidence: [{ source: "workspace topology (project exists)", kind: "human" }],
    },
    atlasMount: {
      state: "unavailable",
      entry: u("never-existed"),
      contract: u("never-existed"),
      evidence: [],
      note: "No Atlas seam declared or implemented.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: NO_AUTHORITY,
    provenance: { attribution: u("not-yet-declared"), pseudonymousOnly: true, supersedes: [] },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: u("cannot-locate"),
    compatibility: u("not-yet-declared"),
    releaseStatus: "unknown",
    lineage: [],
    uncertainty: ["Relationship to Witness/CropZero provenance work is not assessed."],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "mythic-companions",
    displayName: "Mythic Companions",
    lovableProjectId: k("3bf0067a-15dc-4a8e-b246-935d307bcbc6", decl("workspace topology")),
    classification: "prototype_lineage",
    embodimentState: "prototype",
    canonicalTruthOwner: "atlas",
    truthOwnerNote: k(
      "Review closed 2026-08-28 on in-repo evidence: the Mythic framework was transplanted into Atlas, which now owns the register, memory schema, adapter, portraits and route tree. The prototype remains the ancestor, not a competing truth. Atlas ownership covers the TRANSPLANTED implementation only; anything still living solely in project 3bf0067a is out of scope and typed unknown.",
      src("src/modules/companions/integration.ts (MYTHIC_INTEGRATION_MANIFEST)"),
    ),
    standalone: {
      state: "degraded",
      entry: k("Lovable project 3bf0067a", decl("workspace topology")),
      contract: u("never-existed"),
      evidence: [{ source: "workspace topology (project exists)", kind: "human" }],
      note: "Prototype ancestor; retained for provenance.",
    },
    atlasMount: {
      state: "declared",
      entry: k("/atlas/holons (Atlas-internal Holons implementation)", src("src/routes/atlas.holons.tsx")),
      contract: u("never-existed", "No federation contract binds the prototype to the Atlas implementation, and none is needed: nothing at runtime calls it."),
      evidence: [
        { source: "src/modules/companions/integration.ts", kind: "code" },
        { source: "src/modules/software/__tests__/attribution-lineage.test.ts", kind: "test" },
      ],
      note: "Lineage relationship only. The Atlas implementation is a transplant, not a mount, and has no runtime dependency on project 3bf0067a.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k("Prototype preserved as ancestor, not as an equivalent product.", decl("project knowledge")),
      pseudonymousOnly: true,
      supersedes: [],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: u("cannot-locate"),
    compatibility: u("not-yet-declared"),
    releaseStatus: "frozen",
    lineage: [
      "predecessor: Mythic Companions prototype (Lovable project 3bf0067a)",
      "successor: Atlas Holons/Companions implementation (src/modules/companions, /atlas/holons)",
    ],
    uncertainty: [
      "Whether project 3bf0067a still holds unmigrated content beyond MYTHIC_INTEGRATION_MANIFEST has not been inspected; that residue stays typed unknown.",
    ],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "atlas-harmony-hub",
    displayName: "Atlas Harmony Hub",
    lovableProjectId: k("9daa321e-f5ed-4dfc-a51e-7ca72ae5680c", decl("workspace topology")),
    classification: "historical_artifact",
    embodimentState: "historical",
    canonicalTruthOwner: "external",
    truthOwnerNote: k(
      "Historical Atlas/HomeFlow bridge. Never a third runtime truth store between Atlas and HomeFlow.",
      decl("project knowledge"),
    ),
    standalone: {
      state: "degraded",
      entry: k("Lovable project 9daa321e", decl("workspace topology")),
      contract: u("superseded", "Superseded by homeflow-boundary/v1 and atlas-event/v1."),
      evidence: [{ source: "workspace topology (project exists)", kind: "human" }],
    },
    atlasMount: {
      state: "unavailable",
      entry: u("superseded"),
      contract: u("superseded"),
      evidence: [],
      note: "Deliberately not mounted; it is a provenance artifact.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k("Retained as evidence of the earlier bridge design.", decl("project knowledge")),
      pseudonymousOnly: true,
      supersedes: ["Earlier Atlas↔HomeFlow bridge design"],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("superseded") },
    health: u("status-unknown"),
    compatibility: u("superseded"),
    releaseStatus: "frozen",
    lineage: ["predecessor of the current HomeFlow boundary contracts"],
    uncertainty: ["Whether any of its content is still uniquely held there is unverified."],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "hub-architect-helper",
    displayName: "Hub Architect Helper",
    lovableProjectId: k("7560b936-c217-4100-bfe3-c0492b41c5fe", decl("workspace topology")),
    classification: "tooling",
    embodimentState: "tooling",
    canonicalTruthOwner: "external",
    truthOwnerNote: k("Tooling/skill precursor to the system-architect skill; not a product.", decl("project knowledge")),
    standalone: {
      state: "degraded",
      entry: k("Lovable project 7560b936", decl("workspace topology")),
      contract: u("never-existed"),
      evidence: [{ source: "workspace topology (project exists)", kind: "human" }],
    },
    atlasMount: {
      state: "unavailable",
      entry: u("never-existed"),
      contract: u("never-existed"),
      evidence: [],
      note: "Its descendant lives as .agents/skills/system-architect/SKILL.md, which is not a mount.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k("Lineage recorded toward the system-architect skill.", src(".agents/skills/system-architect/SKILL.md")),
      pseudonymousOnly: true,
      supersedes: [],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: u("status-unknown"),
    compatibility: u("never-existed"),
    releaseStatus: "not_released",
    lineage: ["precursor of .agents/skills/system-architect"],
    uncertainty: [],
  },
  // ── Justified embodiments that have no Lovable project. IDs are absent,
  //    never fabricated. ────────────────────────────────────────────────
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "htc-hub",
    displayName: "HTC / Home Trades Hub",
    lovableProjectId: u("never-existed", "No separate Lovable project exists; HTC runs inside Atlas."),
    classification: "domain_hub",
    embodimentState: "fused_pending_extraction",
    canonicalTruthOwner: "atlas",
    truthOwnerNote: k(
      "HTC domain truth currently lives in the Atlas repository as an evolutionary state, not as a design endpoint.",
      src("src/modules/ARCHITECTURE.md"),
    ),
    standalone: {
      state: "unavailable",
      entry: u("never-existed", "Extraction is not authorised in this pass."),
      contract: u("not-yet-declared"),
      evidence: [],
      note: "Standalone absence is valid for fused_pending_extraction.",
    },
    atlasMount: {
      state: "implemented",
      entry: k("/_app/* HTC routes and src/modules/{jobs,quotes,customers,pricing}", src("src/modules/ARCHITECTURE.md")),
      contract: k("in-repo module boundary (no federation contract yet)", src("src/modules/ARCHITECTURE.md")),
      evidence: [
        { source: "src/modules/ARCHITECTURE.md", kind: "doc" },
        { source: "src/components/htc/index.ts", kind: "code" },
      ],
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: ["Atlas identity", "Atlas event spine", "Atlas registries"],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k("Product-specific code physically inside Atlas during extraction.", decl("this pass")),
      pseudonymousOnly: true,
      supersedes: ["The CRM-era claim that these modules ARE Atlas."],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("not-yet-declared") },
    health: k("Operating inside Atlas preview.", src("route tree")),
    compatibility: u("not-yet-declared"),
    releaseStatus: "preview",
    lineage: ["onsite-hero-app CRM origin"],
    uncertainty: ["Extraction boundary, timing and repository destination are undecided."],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "diamond",
    displayName: "Diamond",
    lovableProjectId: u("never-existed", "No standalone Lovable project; Diamond is an Atlas specialisation."),
    classification: "specialisation",
    embodimentState: "nested_only",
    canonicalTruthOwner: "atlas",
    truthOwnerNote: k("Bounded defensive security specialisation inside Atlas.", src("mem/features/diamond-security-seed.md")),
    standalone: {
      state: "unavailable",
      entry: u("never-existed", "Standalone embodiment is not yet created and not yet justified."),
      contract: u("not-yet-declared"),
      evidence: [],
      note: "Not-yet-created is unavailable, never implemented.",
    },
    atlasMount: {
      state: "implemented",
      entry: k("Atlas Diamond surfaces", src("src/components/diamond/LiveRunStream.tsx")),
      contract: k("in-repo module boundary", src("src/components/diamond/LiveRunStream.tsx")),
      evidence: [
        { source: "src/components/diamond/LiveRunStream.tsx", kind: "code" },
        { source: "https://github.com/hometradescompany-director/diamond-security-suite/commit/ab5acf3898801e90ef10e4034e53b5df4f729746 (related standalone identity only; supplied census 2026-11-14)", kind: "doc" },
      ],
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: ["Atlas events", "Atlas evidence"],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k("Seeded under mem/features/diamond-security-seed.md.", src("mem/features/diamond-security-seed.md")),
      pseudonymousOnly: true,
      supersedes: [],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("not-yet-declared") },
    health: u("status-unknown"),
    compatibility: u("not-yet-declared"),
    releaseStatus: "internal",
    lineage: [],
    uncertainty: [
      "Atlas-local diamond remains distinct from the existing standalone diamond-security-suite repository, observed at main ab5acf3898801e90ef10e4034e53b5df4f729746 in the supplied 2026-11-14 census. This is lineage evidence, not a standalone embodiment for this identity or authority for a code move.",
    ],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "diamond-security-suite",
    displayName: "Diamond Security Suite",
    lovableProjectId: u("status-unknown", "Diamond Defend Fortify (bec95c8f-0369-45c6-80bb-9dfb0fea11ba) is a similarly named candidate; repository association and automatic binding remain unverified."),
    classification: "specialisation",
    embodimentState: "standalone_only",
    canonicalTruthOwner: "product",
    truthOwnerNote: k(
      "Diamond Security Suite owns defensive execution, local target authorisation, invocation records, findings, receipts and remediation verification. Atlas retains constitutional/federation truth only.",
      src("hometradescompany-director/diamond-security-suite README.md"),
    ),
    standalone: {
      state: "implemented",
      entry: k(
        "https://github.com/hometradescompany-director/diamond-security-suite",
        src("GitHub repository inspection 2026-09-20"),
      ),
      contract: k(
        "AtlasDiamondHandoff/v1",
        src("hometradescompany-director/diamond-security-suite src/integrations/atlas/handoff.ts"),
      ),
      evidence: [
        { source: "hometradescompany-director/diamond-security-suite README.md", kind: "doc" },
        { source: "https://github.com/hometradescompany-director/diamond-security-suite/commit/ab5acf3898801e90ef10e4034e53b5df4f729746 (repository/main metadata supplied in project discussion, 2026-11-14 Australia/Brisbane)", kind: "doc" },
        { source: "hometradescompany-director/diamond-security-suite src/integrations/atlas/handoff.ts", kind: "code" },
      ],
      note: "The standalone repo is the execution owner. An Atlas handoff is review input only and cannot manufacture an accepted Diamond target.",
    },
    atlasMount: {
      state: "unavailable",
      entry: u("never-existed", "The Atlas-bounded predecessor remains a distinct lineage identity; the standalone Diamond runtime is not mounted into Atlas."),
      contract: u("never-existed", "No shared runtime mount exists."),
      evidence: [],
      note: "Lineage does not merge the standalone product back into Atlas.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k(
        "Standalone repository observed after the 2026-09-10 planned-successor declaration; the earlier declaration remains historical provenance and is superseded only for current embodiment state.",
        src("GitHub repository inspection 2026-09-20"),
      ),
      pseudonymousOnly: true,
      supersedes: [
        "2026-09-10 declaration that Diamond Security Suite was planned but had no repository or implementation.",
      ],
    },
    eventHandoff: {
      contracts: [],
      direction: "none",
      idempotency: u("not-yet-declared", "No authenticated Atlas↔Diamond network transport is asserted in Metropolis Wire v1."),
    },
    health: k(
      "Standalone defensive authority core and invariant suite are implemented; this declaration does not assert production deployment health.",
      src("hometradescompany-director/diamond-security-suite README.md"),
    ),
    compatibility: k(
      "AtlasDiamondHandoff/v1 validates opaque handoff material for local review while Diamond's target register and broker remain the final execution gate.",
      src("Metropolis Wire v1 2026-09-20"),
    ),
    releaseStatus: "internal",
    lineage: ["Diamond bounded interface (seed.diamond-bounded-interface)"],
    uncertainty: [
      "Authenticated Atlas↔Diamond transport remains intentionally absent.",
      "seed.diamond-runtime-expansion remains deferred; this wiring adds no scanner, scheduler, target scope or operation.",
      "No production deployment standing is inferred from repository implementation.",
    ],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "diamond-academia",
    displayName: "Diamond Academia",
    lovableProjectId: u("never-existed", "Planned only; no project authorised."),
    classification: "specialisation",
    embodimentState: "declared_planned",
    canonicalTruthOwner: "unresolved",
    truthOwnerNote: u("not-yet-declared", "If built, standalone-first with a federation seam designed from the start."),
    standalone: {
      state: "unavailable",
      entry: u("never-existed"),
      contract: u("not-yet-declared"),
      evidence: [],
      note: "Declared planned; nothing exists.",
    },
    atlasMount: {
      state: "unavailable",
      entry: u("never-existed"),
      contract: u("not-yet-declared"),
      evidence: [],
      note: "No mount; recording a seed is not authorisation to implement it.",
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: NO_AUTHORITY,
    provenance: { attribution: u("not-yet-declared"), pseudonymousOnly: true, supersedes: [] },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: u("never-existed"),
    compatibility: u("not-yet-declared"),
    releaseStatus: "not_released",
    lineage: ["Diamond"],
    uncertainty: ["Curriculum convergence with Holons is unexplored."],
  },
  {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "jarrod-cobb-typescript-library",
    // Manifest-derived canonical display title; predecessor name is retained
    // as a lineage alias in src/modules/software/library-presentation.ts.
    displayName: LIBRARY_MANIFEST_IDENTITY.canonicalDisplayTitle,
    lovableProjectId: u("never-existed", "No standalone Lovable project exists; the library is nested in Software Hub."),
    classification: "research_programme",
    embodimentState: "nested_only",
    canonicalTruthOwner: "atlas",
    truthOwnerNote: k(
      "Pattern standing is owned by the Software Hub library registry (src/modules/software/library.ts); Atlas owns the shared identity, provenance and audit substrate. The doctoral corpus is a versioned evidence projection, not the truth owner.",
      decl("src/modules/software/library.ts"),
    ),
    standalone: {
      state: "unavailable",
      entry: u("never-existed", "No public package or repository has been created."),
      contract: u("not-yet-declared"),
      evidence: [],
      note: "Publication intent is public; nothing is published, exported or exposed.",
    },
    atlasMount: {
      state: "implemented",
      entry: k("/more/software/library", src("src/routes/_app.more.software.library.tsx")),
      contract: k("JarrodCobbTypeScriptLibrary/v0", src("src/modules/software/library.ts")),
      evidence: [
        { source: "src/modules/software/library.ts", kind: "code" },
        { source: "src/modules/software/__tests__/library.test.ts", kind: "test" },
        { source: "docs/integration/typescript-library-software-hub-2026-08-29.md", kind: "doc" },
      ],
      note: "Developer-facing, authenticated Software Hub lens.",
    },
    capabilitiesOffered: [
      { verb: "read", scope: "library.patterns", note: "Promoted pattern standing, read-only." },
      { verb: "read", scope: "library.scar_tissue", note: "Source evidence entries, read-only." },
    ],
    capabilitiesConsumed: [],
    sharedServicesConsumed: ["atlas.provenance", "atlas.identity"],
    authority: NO_AUTHORITY,
    provenance: {
      attribution: k(
        "Every pattern cites repository provenance at declared or observed confidence; implementation links grant no authority.",
        src("src/modules/software/library.ts"),
      ),
      pseudonymousOnly: true,
      supersedes: [],
    },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: k("v0 registry validates with zero invariant violations under test.", src("src/modules/software/__tests__/library.test.ts")),
    compatibility: k("JarrodCobbTypeScriptLibrary/v0", decl("src/modules/software/library.ts")),
    releaseStatus: "internal",
    lineage: [],
    uncertainty: [
      "The doctoral provenance corpus DOCX is not present in this repository and has not been parsed.",
      "Daodecimal equivalence has no in-repo mapping; it is typed cannot-locate.",
      "Whether durable contribution state (and therefore a table) is required is undecided.",
      "Alias vocabulary (Holonaki Library, Holonaki, Cobi Systems) remains unsettled research language.",
    ],
  },
  ...REPOSITORY_FEDERATION_DECLARATIONS,
];

export function federationViolations(): FederationViolation[] {
  return validateFederationSet(FEDERATION_REGISTRY);
}

export function getFederationDeclaration(softwareId: string): ProductFederationDeclaration | undefined {
  return FEDERATION_REGISTRY.find((d) => d.softwareId === softwareId);
}

/** Declarations that hold a real Lovable project id, in workspace order. */
export function federationProjects(): readonly ProductFederationDeclaration[] {
  return FEDERATION_REGISTRY.filter((d) => d.lovableProjectId.kind === "known");
}
