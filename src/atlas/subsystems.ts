// Atlas — repository-wide A/B/C/D/E subsystem classification and boundary map.
//
// Slice 1 remainder of the 2026-09-11 consolidation pass. This extends the
// existing classification owner (src/atlas/classification.ts, component tiers)
// with the coarser constitutional rubric supplied by the steward:
//
//   A CONSTITUTIONAL / SUBSTRATE   — stays in Atlas
//   B SHARED PORTABLE CONTRACT     — consumable elsewhere, governed by Atlas
//   C BOUNDED PRODUCT              — should eventually leave
//   D INCUBATION SEED              — preserved in Atlas until mature
//   E HISTORICAL / SUPERSEDED      — kept for provenance, not active architecture
//
// This module is declarative and pure. It owns no truth beyond the
// classification itself, grants no authority, and extracts nothing.

export type SubsystemClass = "A" | "B" | "C" | "D" | "E";

export const CLASS_LABEL: Record<SubsystemClass, string> = {
  A: "Constitutional / substrate",
  B: "Shared portable contract",
  C: "Bounded product",
  D: "Incubation seed",
  E: "Historical / superseded",
};

export const CLASS_DISPOSITION: Record<SubsystemClass, string> = {
  A: "Remains in Atlas.",
  B: "May be consumed by other repositories; canonically governed by Atlas.",
  C: "Should eventually become an independent project/repository.",
  D: "Preserved in Atlas until mature.",
  E: "Kept for provenance; not treated as active architecture.",
};

export const CLASS_ORDER: SubsystemClass[] = ["A", "B", "C", "D", "E"];

/** Who is authoritative for a subsystem's data. */
export type TruthOwner = "atlas" | "product" | "external" | "unresolved";

/** How another system may reach this subsystem, if at all. */
export type InterfaceMode = "read_only" | "executable" | "internal_only" | "none";

export interface Subsystem {
  /** Source directory, repository-relative. */
  path: string;
  name: string;
  klass: SubsystemClass;
  /** Which bounded product claims it, when it is not Atlas-owned. */
  product?: "hubs" | "homeflow" | "diamond" | "cropzero" | "media-forge" | "witness";
  truthOwner: TruthOwner;
  /** Exposure to systems outside Atlas. */
  interfaceMode: InterfaceMode;
  rationale: string;
}

export const SUBSYSTEMS: readonly Subsystem[] = [
  // ---------------- A · constitutional / substrate ----------------
  { path: "src/modules/registry", name: "Universal Registry Framework", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Identity substrate. Every registry in every hub declares through this one contract." },
  { path: "src/modules/relationships", name: "Relationship engine", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Edges, attributes and costs. Relationship is a spine layer, not a product feature." },
  { path: "src/modules/steward", name: "Event spine / steward emission", klass: "A", truthOwner: "atlas", interfaceMode: "executable",
    rationale: "system_events is the nervous system. Emission is executable, but only through the declared envelope." },
  { path: "src/modules/permissions", name: "Capability / permission vocabulary", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Capability vocabulary is constitutional. Grant semantics remain unresolved for consent-inverted domains." },
  { path: "src/modules/provenance-intake", name: "Provenance intake and custody", klass: "A", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Custody of bytes precedes interpretation. Never delegated to a product." },
  { path: "src/modules/provenance-docs", name: "Provenance documentation surface", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Renders provenance; declares none." },
  { path: "src/modules/self-provenance", name: "Self-provenance line + Guardian", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Atlas's account of its own history, including the Guardian review record." },
  { path: "src/modules/auditability", name: "Recursive auditability / epistemic standing", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Standing vocabulary (observed / inferred / expected / unobserved) is constitutional." },
  { path: "src/modules/epistemic-middleware", name: "Epistemic middleware", klass: "A", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Applies standing at the boundary; must not be forkable per product." },
  { path: "src/modules/holonarchy", name: "Holonarchy: Holon templates, seeds, rehearsal", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "187 Holon templates, bounded identity, deferred-seed register, migration rehearsal." },
  { path: "src/modules/holons", name: "Holon projections", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Derived projection over Holonarchy. Never a second truth store." },
  { path: "src/modules/constitution", name: "Constitution / A1-A1 perspective lock", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "A1-A1 remains active and provisional; topology locks live here." },
  { path: "src/modules/saint-nick", name: "Saint Nick knowledge distribution", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Coordinated distribution of accepted developments. Proposal only; local authority is preserved." },
  { path: "src/modules/steward-induction", name: "Threshold ritual / steward induction", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Threshold Guardian doctrine. Runtime remains deferred." },
  { path: "src/modules/identity-coherence", name: "Identity Coherence Budget (C11)", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Pure evaluator over identity continuity. Industry-agnostic." },
  { path: "src/modules/incubation", name: "Incubation protocol", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "The rule that governs what may leave incubation is itself constitutional." },
  { path: "src/modules/cohesion", name: "Cohesion baseline", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Structural self-measurement of the repository." },
  { path: "src/modules/entity-core", name: "Entity core", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Notes, attachments, link-or-create: one contract behind every registry's detail surface." },
  { path: "src/modules/consoles", name: "Console layer (Domain → Console → Module)", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Topology / catalogue. Contradiction #1 (Domain vs Console) is still open." },
  { path: "src/modules/eyes", name: "Observer / Eyes projection infrastructure", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Observer subject and epistemic source are separated here; projections are non-authoritative." },
  { path: "src/modules/knowledge", name: "Knowledge registry", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Knowledge preservation is a spine responsibility, not a product feature." },
  { path: "src/modules/software", name: "Software / federation registry", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Product Federation Registry: identity, embodiment state, edge status, evidence." },
  { path: "src/modules/integration", name: "Integration seams", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Declares seams; performs no product work." },
  { path: "src/modules/security", name: "Security posture (Atlas-side)", klass: "A", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Atlas's own posture. Distinct from the Diamond product." },
  { path: "src/modules/secure-display", name: "Secure Display capability", klass: "A", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Provider-neutral display and capture-protection policy. Atlas owns intent and classification; platform shells own the enforcement mechanism." },
  { path: "src/modules/secrets", name: "Secret census", klass: "A", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Never crosses a boundary in any form." },
  { path: "src/modules/gateway", name: "Atlas gateway / customs gate", klass: "A", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Boundary control. Executable only from inside Atlas." },
  { path: "src/modules/settings", name: "Settings", klass: "A", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Host configuration surface; never a product concern." },
  { path: "src/modules/research-access", name: "Research access control", klass: "A", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Access boundary over steward research." },
  { path: "src/modules/steward-research", name: "Steward research", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Stewardship layer research record; Atlas-owned." },
  { path: "src/modules/cellular-dbms", name: "Cellular DBMS substrate", klass: "A", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Storage substrate experiment bound to Atlas internals." },
  { path: "src/modules/skill-diagnostics", name: "Skill diagnostics", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Measures the agent-facing skill surface of the host." },
  { path: "src/modules/business-rules", name: "Business-rule vocabulary", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Rule declaration substrate; the rules themselves are hub-scoped." },
  { path: "src/modules/cost-review", name: "Cost review", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Host-level spend observation. No spending authority." },
  { path: "src/modules/cloud", name: "Cloud posture", klass: "A", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Host runtime and cloud posture facts; Atlas-internal." },
  { path: "src/modules/cosmos", name: "Cosmos telemetry / orbit events", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Host observation surface over the event spine." },
  { path: "src/modules/council", name: "Council/v0 advisory table", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Advisory multi-seat table. Seats hold no authority; one evidenced transport, the rest typed absences." },
  { path: "src/modules/tenancy", name: "Trade-business tenancy + fixture ingestion", klass: "B", truthOwner: "htc", interfaceMode: "read_write",
    rationale: "Owns trade-business account identity, membership and active context for the fused HTC domain. Not Atlas identity; CRM tables keep their own truth owners." },
  { path: "src/atlas", name: "Atlas manifest, hubs, projections", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Hub manifest and industry projections. src/atlas/index.ts is a deprecated internal barrel (see E)." },
  { path: "src/library", name: "Library boundary", klass: "A", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Default-deny admission rule for the workspace contract." },

  // ---------------- B · shared portable contract ----------------
  { path: "src/contracts", name: "Contract root", klass: "B", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Root of every versioned Atlas-governed contract; consumable elsewhere, canonically governed here." },
  { path: "src/contracts/atlas-host-contract.v1.ts", name: "AtlasHostContract/v1", klass: "B", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Narrow guest capability boundary. First guest: Alice Chess." },
  { path: "src/contracts/homeflow-boundary", name: "homeflow-boundary/v1", klass: "B", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Atlas's declaration of the HomeFlow seam. HomeFlow owns its product truth." },
  { path: "src/contracts/atlas-snapshot-adapter", name: "AtlasSnapshotAdapter/v1", klass: "B", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Bounded snapshot export (Founder's Compass). Read-only by construction." },
  { path: "src/contracts/product-federation", name: "product-federation/v0 + atlas-provider", klass: "B", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Generic federation contract. grantsAuthority is false; connection never implies permission." },
  { path: "src/modules/knowledge/contract", name: "atlas-knowledge/v1", klass: "B", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Knowledge export envelope for guest products." },
  { path: "src/index.ts", name: "Curated workspace barrel", klass: "B", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "The only sanctioned cross-project import surface; default-deny." },
  { path: "src/shared", name: "Shared UI / types / utils", klass: "B", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Product-free presentation and helpers." },
  { path: "src/witness", name: "Witness SDK", klass: "B", product: "witness", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Portable evidence chain. Governed by Atlas provenance doctrine; consumable elsewhere." },

  // ---------------- C · bounded product ----------------
  { path: "src/modules/diamond", name: "Diamond bounded security interface", klass: "C", product: "diamond", truthOwner: "product", interfaceMode: "read_only",
    rationale: "Bounded interface established; runtime expansion deferred. Candidate repo: diamond-security-suite." },
  { path: "src/modules/homeflow-sync", name: "HomeFlow sync / drift / audit export", klass: "C", product: "homeflow", truthOwner: "product", interfaceMode: "read_only",
    rationale: "HomeFlow owns product truth; Atlas keeps the federation declaration and event handoff only." },
  { path: "src/modules/jobs", name: "Jobs", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "HTC job lifecycle; operational, not constitutional." },
  { path: "src/modules/quotes", name: "Quote lifecycle", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only",
    rationale: "Implicated in contradiction #2 (Quote/Job/Invoice/Project identity)." },
  { path: "src/modules/quote-modules", name: "Quote modules", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "HTC quote composition blocks; sector-specific." },
  { path: "src/modules/assemblies", name: "Assemblies", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Construction build blocks." },
  { path: "src/modules/materials", name: "Materials", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Trade material catalogue; sector-specific." },
  { path: "src/modules/pricing", name: "Pricing engine", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Trade margin and markup logic; no sibling analogue." },
  { path: "src/modules/supplier-hub", name: "Supplier hub / procurement", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Trade supply chain and procurement; sector-specific." },
  { path: "src/modules/customers", name: "Customers", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Operational CRM projection." },
  { path: "src/modules/customer-portal", name: "Customer portal", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Token-scoped external view; currently customer-shaped throughout." },
  { path: "src/modules/finance", name: "Finance", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Invoicing and money movement." },
  { path: "src/modules/properties", name: "Property OS", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Place survives as a primitive; this projection is HTC-shaped." },
  { path: "src/modules/services", name: "Services catalogue", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "HTC service catalogue definitions; sector-specific." },
  { path: "src/modules/construction-modules", name: "Construction modules", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Sector-specific construction procedure library." },
  { path: "src/modules/dashboard", name: "Today / home dashboard", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Salience is an industry judgement; forks per hub." },
  { path: "src/modules/intelligence", name: "Pillar KPI grid", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Metric selection is hub-scoped." },
  { path: "src/modules/communications", name: "Communications", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Operational messaging surface." },
  { path: "src/modules/trade-assistant", name: "Trade Assistant", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Domain-specialist agent." },
  { path: "src/modules/document-intake", name: "Document intake", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Pattern transfers; the extraction contract does not exist yet." },
  { path: "src/modules/devices", name: "Devices registry + heartbeat", klass: "C", product: "hubs", truthOwner: "product", interfaceMode: "read_only", rationale: "Field devices; identity class is shared, the fleet is not." },
  { path: "src/cropzero", name: "CropZero SDK", klass: "C", product: "cropzero", truthOwner: "product", interfaceMode: "read_only", rationale: "Bounded media SDK. Release lifecycle undeclared; not extracted in this pass." },

  // ---------------- D · incubation seed ----------------
  {
    path: "src/modules/alice-solitaire",
    name: "Alice Solitaire chamber kernel",
    klass: "D",
    truthOwner: "atlas",
    interfaceMode: "internal_only",
    rationale:
      "Deterministic experiment with local Witness receipts; no public route, model execution or automatic runtime activation.",
  },
  { path: "src/modules/native-crud", name: "Native CRUD conversational workspace", klass: "D", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Editor-local incubation surface over existing companion conversations; no independent authority or public execution contract." },
  { path: "src/modules/halo", name: "HALO (formerly CAT/JAZZA) simulation", klass: "D", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Pure barrier/growth simulation; shown as a read-only receipt in Iris. No I/O, tables or authority." },
  { path: "src/modules/holon-genome", name: "Holon Genome inspection model", klass: "D", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Deterministic local inheritance and relationship simulation; inspection only, with no storage, network, events or authority." },
  { path: "src/modules/mythic-halls", name: "Mythic Halls eligibility projection", klass: "D", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Pure fail-closed remembrance eligibility evaluation; references are not evidence of admission, ratification, publication or authority." },
  { path: "src/modules/cat-jazza", name: "CAT/JAZZA (former name of HALO)", klass: "D", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Alias re-export of src/modules/halo kept so old imports and links survive the rename." },
  { path: "src/modules/holonarchy/seeds", name: "Deferred-seed register", klass: "D", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Diamond runtime expansion, Threshold Guardian, Ethical Review Panel, Traffic live control, AR HUD." },
  { path: "src/modules/companions", name: "Companions", klass: "D", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Reconciled into Holons; retained as a maturing surface, not a second truth." },
  { path: "src/modules/ip-archive", name: "IP archive", klass: "D", truthOwner: "atlas", interfaceMode: "read_only", rationale: "Preserved material awaiting a governing contract." },

  // ---------------- E · historical / superseded ----------------
  { path: "src/atlas/index.ts", name: "Legacy Atlas barrel", klass: "E", truthOwner: "atlas", interfaceMode: "internal_only",
    rationale: "Deprecated as a cross-project surface; still the internal app barrel. Contradiction left open." },
  { path: "src/modules/software/legacy-contradictions.ts", name: "Legacy contradiction register", klass: "E", truthOwner: "atlas", interfaceMode: "read_only",
    rationale: "Historical record of superseded architecture claims." },
] as const as readonly Subsystem[];

// ---------------------------------------------------------------------------
// Boundary / dependency map
// ---------------------------------------------------------------------------

export interface BoundaryEdge {
  from: string;
  to: string;
  /** What actually moves. */
  carries: string;
  direction: "atlas_to_product" | "product_to_atlas" | "bidirectional";
  mode: InterfaceMode;
  /** Which side is authoritative for the data on this edge. */
  authoritative: TruthOwner;
}

export const BOUNDARY_EDGES: readonly BoundaryEdge[] = [
  { from: "atlas", to: "homeflow", carries: "federation declaration, pseudonymous identity mapping", direction: "atlas_to_product", mode: "read_only", authoritative: "atlas" },
  { from: "homeflow", to: "atlas", carries: "attributable events and evidence handoff (/api/public/v1/integrations/homeflow/events)", direction: "product_to_atlas", mode: "executable", authoritative: "product" },
  { from: "atlas", to: "diamond", carries: "capability vocabulary, ceilings, receipts (RC-DIAMOND-001/002)", direction: "atlas_to_product", mode: "read_only", authoritative: "atlas" },
  { from: "diamond", to: "atlas", carries: "bounded findings and evidence", direction: "product_to_atlas", mode: "read_only", authoritative: "product" },
  { from: "atlas", to: "hubs", carries: "registry framework, event spine, relationship engine, provenance", direction: "atlas_to_product", mode: "read_only", authoritative: "atlas" },
  { from: "hubs", to: "atlas", carries: "operational events into system_events", direction: "product_to_atlas", mode: "executable", authoritative: "product" },
  { from: "atlas", to: "alice-chess", carries: "AtlasHostContract/v1 guest capability grant", direction: "atlas_to_product", mode: "read_only", authoritative: "atlas" },
  { from: "atlas", to: "founders-compass", carries: "AtlasSnapshotAdapter/v1 bounded snapshot", direction: "atlas_to_product", mode: "read_only", authoritative: "atlas" },
] as const;

/** Things that must never cross a product boundary, in either direction. */
export const MUST_NEVER_CROSS: readonly { subject: string; reason: string }[] = [
  { subject: "Secrets, tokens and service-role credentials", reason: "Custody is non-transferable; a copy is a breach, not an integration." },
  { subject: "Raw personally identifying data", reason: "Cross-boundary references are pseudonymous by constitutional rule." },
  { subject: "Permission grants", reason: "A connection never implies authority; grants are made locally by the receiving authority." },
  { subject: "Write access to system_events history", reason: "The event spine is append-only and Atlas-owned; products emit, they do not rewrite." },
  { subject: "Holon template registry mutation", reason: "The 187 templates are constitutional; products project them, never edit them." },
  { subject: "A1-A1 perspective classification", reason: "Locked. No product may reclassify it." },
  { subject: "Deferred-seed promotion", reason: "Promotion requires a human-authored standing record inside Atlas." },
  { subject: "Supabase schema authority", reason: "Schema change is a stewarded migration, never a product-side side effect." },
] as const;

// ---------------------------------------------------------------------------
// Derived views
// ---------------------------------------------------------------------------

export function byClass(klass: SubsystemClass): Subsystem[] {
  return SUBSYSTEMS.filter((s) => s.klass === klass);
}

export function classCounts(): { klass: SubsystemClass; count: number }[] {
  return CLASS_ORDER.map((k) => ({ klass: k, count: byClass(k).length }));
}

/** What Atlas owns: everything whose truth owner is Atlas. */
export function atlasOwned(): Subsystem[] {
  return SUBSYSTEMS.filter((s) => s.truthOwner === "atlas");
}

/** What a given product owns. */
export function productOwned(product: NonNullable<Subsystem["product"]>): Subsystem[] {
  return SUBSYSTEMS.filter((s) => s.product === product && s.truthOwner === "product");
}

/** Subsystems reachable from outside Atlas at all. */
export function crossesBoundary(): Subsystem[] {
  return SUBSYSTEMS.filter((s) => s.interfaceMode === "read_only" || s.interfaceMode === "executable");
}

export function executableInterfaces(): Subsystem[] {
  return SUBSYSTEMS.filter((s) => s.interfaceMode === "executable");
}

export function subsystemAt(path: string): Subsystem | undefined {
  return SUBSYSTEMS.find((s) => s.path === path);
}

/** Modules under src/modules that carry no classification. Typed absence. */
export function unclassifiedModules(moduleDirs: readonly string[]): string[] {
  const classified = new Set(SUBSYSTEMS.map((s) => s.path));
  return moduleDirs.filter((d) => !classified.has(`src/modules/${d}`));
}

export const CLASSIFICATION_NO_CLAIMS = [
  "Classification is a disposition, not an extraction: nothing has left Atlas.",
  "A class C entry is not evidence that the product is extraction-ready.",
  "Truth owner records who is authoritative today, not who should be.",
  "Interface mode describes the sanctioned seam, not an enforced runtime policy.",
] as const;
