// Software Hub — The Jarrod Cobb TypeScript Library (v0 registry).
//
// WHAT THIS OWNS
//   The standing of reusable architectural patterns extracted from Atlas: the
//   normalised requirement, its maturity, its authority to be promoted, its
//   reversibility requirement and its lineage.
//
// WHAT THIS KNOWS (but does not own)
//   Scar-tissue evidence entries (source observations), Atlas modules,
//   contracts, routes and tests referenced as implementation links, and the
//   external doctoral corpus, which is a VERSIONED EVIDENCE PROJECTION and
//   never the truth owner.
//
// WHAT IT EMITS
//   Nothing in v0. Declarative typed data; no storage, no migration, no runtime
//   writes. Durable contribution state would be the first thing to justify a
//   table — it is not justified yet.
//
// WHAT RELATIONSHIPS IT MAINTAINS
//   evidence -> pattern (promotion, one direction, never automatic)
//   pattern  -> implementation (module / contract / test / route)
//   pattern  -> pattern (supersedes / refines / retracts)
//
// INVARIANT: presence in the evidence corpus is not standing. A source item
// never becomes doctrine merely by existing.

import { k, u, type Field, type ProvenanceRef } from "./types";

export const LIBRARY_CONTRACT = "JarrodCobbTypeScriptLibrary/v0" as const;

/** Programme identity. The canonical name is not negotiable in this pass. */
export const LIBRARY_IDENTITY = {
  libraryId: "jarrod-cobb-typescript-library",
  canonicalName: "The Jarrod Cobb TypeScript Library",
  version: "v0",
  /**
   * Unsettled research vocabulary. Recorded so the language is not lost, and
   * explicitly NOT promoted: none of these are the programme's name.
   */
  aliases: [
    { term: "Holonaki Library", standing: "unsettled_research_vocabulary" as const },
    { term: "Holonaki", standing: "unsettled_research_vocabulary" as const },
    { term: "Cobi Systems", standing: "unsettled_research_vocabulary" as const },
  ],
  proposition:
    "Mature architectural requirements can be formalised as typed, reusable knowledge carrying provenance, authority, maturity, reversibility, verification and equivalence.",
  truthOwner:
    "Software Hub library registry (this module) for pattern standing; Atlas for shared identity, provenance, relationships and audit.",
} as const;

/** Where evidence lives. A projection is a reference, never the owner. */
export interface EvidenceProjection {
  id: string;
  title: string;
  /** Present in this repository? Typed, never assumed. */
  presentInRepo: boolean;
  role: "versioned_evidence_projection";
  truthOwner: string;
  note: string;
}

export const EVIDENCE_PROJECTIONS: readonly EvidenceProjection[] = [
  {
    id: "cs-doctoral-provenance-corpus-2026-08-29",
    title: "THE-JARROD-COBB-TYPESCRIPT-LIBRARY-CS-DOCTORAL-PROVENANCE-CORPUS-2026-08-29.docx",
    presentInRepo: false,
    role: "versioned_evidence_projection",
    truthOwner: LIBRARY_IDENTITY.truthOwner,
    note:
      "Named in the Phase 2 continuation manifest. The file is not in this repository, has not been parsed, and nothing in the v0 seed derives from it. The seed derives from current Atlas architecture.",
  },
];

// ── Vocabulary ───────────────────────────────────────────────────────────

/** Standing of a pattern. Aligned to the manifest vocabulary. */
export type LibraryMaturity = "observed" | "candidate" | "validated" | "superseded";

export const LIBRARY_MATURITIES = [
  "observed",
  "candidate",
  "validated",
  "superseded",
] as const satisfies readonly LibraryMaturity[];

export type PatternCategory =
  | "identity"
  | "event"
  | "relationship"
  | "evidence"
  | "authority"
  | "projection"
  | "lifecycle";

export type PublicationIntent = "public" | "internal";
export type CurrentAvailability = "unpublished" | "internal_preview" | "published";

export interface PublicationState {
  intent: PublicationIntent;
  availability: CurrentAvailability;
  /** Public package or repository. Typed absence until one genuinely exists. */
  publicArtifact: Field<string>;
  /** Structural reminder: intent is not exposure. */
  impliesUnauthenticatedExposure: false;
}

export const LIBRARY_PUBLICATION: PublicationState = {
  intent: "public",
  availability: "internal_preview",
  publicArtifact: u("never-existed", "No public package or repository has been created for this library."),
  impliesUnauthenticatedExposure: false,
};

/** Who may change or promote standing. A link is not an authority. */
export interface PatternAuthority {
  /** Role/permission reference that may promote maturity. */
  promotedBy: string;
  /** Structurally pinned: implementation links grant nothing. */
  implementationLinksGrantAuthority: false;
}

const AUTHORITY: PatternAuthority = {
  promotedBy: "Atlas steward authority (src/modules/software/stewardship-authority.ts)",
  implementationLinksGrantAuthority: false,
};

// ── Source evidence (scar tissue) ────────────────────────────────────────

/**
 * A scar-tissue entry is an OBSERVATION: something that went wrong, or a
 * constraint discovered under pressure. It carries no standing of its own.
 */
export interface ScarTissueEvidence {
  readonly id: string;
  readonly title: string;
  /** What was actually observed, stated without generalising. */
  readonly observation: string;
  readonly provenance: readonly ProvenanceRef[];
  /** Fixed: evidence is never doctrine. */
  readonly standing: "source_evidence";
}

const ev = (source: string): ProvenanceRef => ({ source, confidence: "observed" });
const dec = (source: string): ProvenanceRef => ({ source, confidence: "declared" });

export const SCAR_TISSUE: readonly ScarTissueEvidence[] = [
  {
    id: "scar.typed-absence",
    title: "Silent absence hid a missing column",
    observation:
      "The webhook registry had no payload-hash column. Filtering silently ignored the field until the absence was typed as unavailable in the query model.",
    provenance: [ev("src/modules/integration/homeflow/registry.ts"), ev("docs/integration/webhook-registry-operations-2026-08-29.md")],
    standing: "source_evidence",
  },
  {
    id: "scar.fabricated-vocabulary",
    title: "A verification outcome was nearly invented",
    observation:
      "`no_matching_secret` was requested, but Atlas verifies against exactly one configured secret per direction, so the state had no referent. It was excluded and the real states documented instead.",
    provenance: [ev("src/modules/integration/homeflow/registry.ts")],
    standing: "source_evidence",
  },
  {
    id: "scar.parallel-registry",
    title: "A second receipt store was almost created",
    observation:
      "'Webhook Registry' read as a new database. It was implemented as a projection over integration_inbound_events / integration_outbox / integration_outbox_attempts instead.",
    provenance: [ev("src/modules/integration/homeflow/registry.ts"), ev("docs/integration/webhook-registry-operations-2026-08-29.md")],
    standing: "source_evidence",
  },
  {
    id: "scar.connection-authority",
    title: "A declared connection read as a permission",
    observation:
      "Federation declarations were interpreted as granting access. The contract pinned grantsAuthority to false and narrowed the verb vocabulary to read/observe/propose/host.",
    provenance: [ev("src/contracts/product-federation/v0/index.ts")],
    standing: "source_evidence",
  },
  {
    id: "scar.nested-projection",
    title: "A nested presence looked like a second truth",
    observation:
      "HomeFlow inside Atlas appeared to be an Atlas-owned copy. The declaration separates embodiment from canonical truth owner and forbids a deep product holon owning truth in Atlas.",
    provenance: [ev("src/contracts/product-federation/v0/index.ts"), ev("docs/integration/architecture-federation-pass-2026-08-28.md")],
    standing: "source_evidence",
  },
  {
    id: "scar.silent-overwrite",
    title: "Renaming would have erased lineage",
    observation:
      "Companions became Holons. Rather than renaming in place, the prior identity was preserved with a compatibility redirect and lineage records.",
    provenance: [ev("docs/integration/companions-to-holons-reconciliation-2026-08-29.md")],
    standing: "source_evidence",
  },
  {
    id: "scar.irreversible-migration",
    title: "A security migration needed protection from rollback",
    observation:
      "Quote-security migrations could be reverted with federation work, reintroducing privilege escalation. A SHA-pinned protected-migrations guard was added.",
    provenance: [ev("scripts/protected-migrations.mjs"), ev(".github/workflows/protected-migrations.yml")],
    standing: "source_evidence",
  },
  {
    id: "scar.capability-boundary",
    title: "Inbound events needed least-privilege capability checks",
    observation:
      "Tenant registration alone was insufficient; each inbound event type was bound to a narrow observe:* capability with deny-by-default tenants.",
    provenance: [ev("src/modules/integration")],
    standing: "source_evidence",
  },
  {
    id: "scar.representation-vs-truth",
    title: "A document was treated as the system",
    observation:
      "Recovered external books were registered as known-external, recovered-but-not-yet-mounted, keeping the source distinct from any mounted payload.",
    provenance: [ev("docs/integration/saint-nick-holons-wisdom-2026-08-28.md")],
    standing: "source_evidence",
  },
  {
    id: "scar.observed-over-presumed",
    title: "Architectural intent was mistaken for an implemented edge",
    observation:
      "Federation edges were being read as live. Edge state became explicit (declared | implemented | tested | degraded | unavailable | unknown) with evidence required for implemented/tested.",
    provenance: [ev("src/contracts/product-federation/v0/index.ts")],
    standing: "source_evidence",
  },
];

// ── Promoted patterns ────────────────────────────────────────────────────

export interface ImplementationLink {
  kind: "module" | "contract" | "test" | "route" | "script" | "doc";
  ref: string;
}

export interface PatternLineage {
  supersedes: readonly string[];
  refines: readonly string[];
  retracts: readonly string[];
}

export interface LibraryPattern {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly category: PatternCategory;
  /** One normalised architectural requirement. */
  readonly requirement: string;
  /** Scar-tissue ids this pattern was promoted from. Never empty. */
  readonly evidenceRefs: readonly string[];
  readonly provenance: readonly ProvenanceRef[];
  readonly authority: PatternAuthority;
  readonly maturity: LibraryMaturity;
  /** What must be true for an implementation of this pattern to be reversible. */
  readonly reversibility: Field<string>;
  /** Conformance/verification receipts: test files or CI gates. */
  readonly verificationReceipts: readonly string[];
  /** Daodecimal / cross-system equivalence references, typed when unknown. */
  readonly equivalence: Field<readonly string[]>;
  readonly implementationLinks: readonly ImplementationLink[];
  readonly lineage: PatternLineage;
  readonly publication: PublicationState;
  readonly uncertainty: readonly string[];
}

const NO_LINEAGE: PatternLineage = { supersedes: [], refines: [], retracts: [] };
const NO_EQUIVALENCE = u<readonly string[]>(
  "not-yet-declared",
  "No Daodecimal equivalence mapping has been recorded for this pattern.",
);

export const LIBRARY_PATTERNS: readonly LibraryPattern[] = [
  {
    id: "pattern.identity-events-relationships-continuity",
    name: "Identity, events, relationships, continuity",
    version: "1.0.0",
    category: "identity",
    requirement:
      "Any entity with persistent identity is modelled as a living timeline: stable identity, an append-only event history, first-class relationships, and a current state derived from those events rather than stored as the only truth.",
    evidenceRefs: ["scar.silent-overwrite", "scar.representation-vs-truth"],
    provenance: [dec("src/modules/registry/DOCTRINE.md"), ev("src/modules/registry/types.ts")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k(
      "Derived state may be recomputed from the event history; no rollback discards events.",
      dec("src/modules/registry/DOCTRINE.md"),
    ),
    verificationReceipts: ["src/modules/registry", "src/modules/software/__tests__"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [
      { kind: "module", ref: "src/modules/registry" },
      { kind: "doc", ref: "src/modules/registry/DOCTRINE.md" },
    ],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.typed-absence",
    name: "Typed absence over silent absence",
    version: "1.0.0",
    category: "evidence",
    requirement:
      "A value is either known with provenance or explicitly unknown with a typed reason. Absence is never silent, never null-by-default, and never inferred away.",
    evidenceRefs: ["scar.typed-absence", "scar.fabricated-vocabulary"],
    provenance: [ev("src/modules/software/types.ts"), ev("mem/doctrine/preserve-the-path.md")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k(
      "Typed absence is additive; removing it would lose information, so it is not reversed, only resolved.",
      dec("mem/doctrine/preserve-the-path.md"),
    ),
    verificationReceipts: ["src/contracts/product-federation/__tests__/contract.test.ts"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [
      { kind: "module", ref: "src/modules/software/types.ts" },
      { kind: "module", ref: "src/components/software/primitives.tsx" },
      { kind: "module", ref: "src/modules/integration/homeflow/registry.ts" },
    ],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.observed-over-presumed",
    name: "Observed state over presumed state",
    version: "1.0.0",
    category: "evidence",
    requirement:
      "A connection, capability or health claim is recorded at its observed level (declared, implemented, tested, degraded, unavailable, unknown) and requires evidence before claiming implementation.",
    evidenceRefs: ["scar.observed-over-presumed"],
    provenance: [ev("src/contracts/product-federation/v0/index.ts")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k("A state may be downgraded to unknown without data loss.", dec("src/contracts/product-federation/v0/index.ts")),
    verificationReceipts: ["src/contracts/product-federation/__tests__/contract.test.ts"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [
      { kind: "contract", ref: "src/contracts/product-federation/v0/index.ts" },
      { kind: "route", ref: "/more/software/federation" },
    ],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.no-parallel-shadow-architecture",
    name: "No parallel shadow architecture",
    version: "1.0.0",
    category: "projection",
    requirement:
      "A new operator-facing surface extends the existing substrate as a projection. A second store for data an existing table already owns is a defect, not a feature.",
    evidenceRefs: ["scar.parallel-registry"],
    provenance: [ev("src/modules/integration/homeflow/registry.ts"), ev("docs/integration/webhook-registry-operations-2026-08-29.md")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k("A projection can be deleted without losing canonical data.", ev("src/modules/integration/homeflow/registry.ts")),
    verificationReceipts: ["src/modules/integration/homeflow/__tests__/registry.test.ts"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [
      { kind: "module", ref: "src/modules/integration/homeflow/registry.ts" },
      { kind: "route", ref: "/more/homeflow-integration-registry" },
    ],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.provenance-first-class",
    name: "Provenance is first-class",
    version: "1.0.0",
    category: "evidence",
    requirement:
      "Every consequential value carries where it came from and at what confidence (declared, observed, inferred, mocked). Confidence is displayed, not flattened.",
    evidenceRefs: ["scar.representation-vs-truth", "scar.observed-over-presumed"],
    provenance: [ev("src/modules/software/types.ts"), ev("src/modules/provenance-docs")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k("Provenance records are append-only; they are superseded, never edited in place.", dec("mem/protocols/developmental-provenance.md")),
    verificationReceipts: ["src/modules/provenance-docs"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [
      { kind: "module", ref: "src/modules/provenance-docs" },
      { kind: "module", ref: "src/modules/software/types.ts" },
    ],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.connection-does-not-imply-authority",
    name: "Connection does not imply authority",
    version: "1.0.0",
    category: "authority",
    requirement:
      "A declared edge between systems is a channel. Authority is granted separately, with a narrow verb and an explicit scope, and the absence of a grant is structural rather than conventional.",
    evidenceRefs: ["scar.connection-authority"],
    provenance: [ev("src/contracts/product-federation/v0/index.ts"), ev("src/contracts/atlas-host-contract.v1.ts")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k("Capabilities are revocable per scope without removing the edge.", ev("src/contracts/product-federation/v0/index.ts")),
    verificationReceipts: ["src/contracts/product-federation/__tests__/contract.test.ts"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [
      { kind: "contract", ref: "src/contracts/product-federation/v0/index.ts" },
      { kind: "contract", ref: "src/contracts/atlas-host-contract.v1.ts" },
    ],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.nested-projection-is-not-second-truth",
    name: "Nested projection is not a second truth",
    version: "1.0.0",
    category: "projection",
    requirement:
      "One software identity may hold several embodiments. Exactly one canonical truth owner is declared, and a nested presence points at that owner rather than copying it.",
    evidenceRefs: ["scar.nested-projection"],
    provenance: [ev("src/contracts/product-federation/v0/index.ts"), ev("src/modules/software/federation.ts")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k("A mount can be withdrawn without migrating data, because it never held truth.", ev("src/modules/software/federation.ts")),
    verificationReceipts: ["src/contracts/product-federation/__tests__/homeflow-pair.test.ts"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [
      { kind: "module", ref: "src/modules/software/federation.ts" },
      { kind: "test", ref: "src/contracts/product-federation/__tests__/homeflow-pair.test.ts" },
    ],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.representation-vs-constitutional-truth",
    name: "Representation versus constitutional truth",
    version: "1.0.0",
    category: "evidence",
    requirement:
      "A document, export or corpus is a versioned projection of state. It may be cited as evidence and must never be treated as the owner of the state it describes.",
    evidenceRefs: ["scar.representation-vs-truth"],
    provenance: [ev("docs/integration/saint-nick-holons-wisdom-2026-08-28.md"), dec("docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k("A projection can be regenerated or discarded without touching the truth owner.", dec("docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md")),
    verificationReceipts: ["src/modules/software/__tests__/library.test.ts"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [{ kind: "module", ref: "src/modules/software/library.ts" }],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.append-supersede-over-overwrite",
    name: "Append and supersede over silent overwrite",
    version: "1.0.0",
    category: "lifecycle",
    requirement:
      "A change records a new state that supersedes the prior one. The prior identity, name or claim remains inspectable, with a compatibility path where callers exist.",
    evidenceRefs: ["scar.silent-overwrite"],
    provenance: [ev("docs/integration/companions-to-holons-reconciliation-2026-08-29.md")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k("Superseding is itself reversible because the superseded record is retained.", ev("docs/integration/companions-to-holons-reconciliation-2026-08-29.md")),
    verificationReceipts: ["src/modules/holons"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [
      { kind: "module", ref: "src/modules/holons" },
      { kind: "route", ref: "/atlas/holons" },
    ],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.reversible-bounded-implementation",
    name: "Reversible bounded implementation",
    version: "1.0.0",
    category: "lifecycle",
    requirement:
      "Each implementation pass states its rollback path before it lands, and changes that must not be rolled back (security fixes) are pinned and excluded from that path explicitly.",
    evidenceRefs: ["scar.irreversible-migration"],
    provenance: [ev("scripts/protected-migrations.mjs"), ev("docs/integration/architecture-federation-pass-2026-08-28.md")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k(
      "Rollback scope is enumerated per pass; protected migrations are SHA-pinned and CI-guarded.",
      ev(".github/workflows/protected-migrations.yml"),
    ),
    verificationReceipts: [".github/workflows/protected-migrations.yml"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [
      { kind: "script", ref: "scripts/protected-migrations.mjs" },
      { kind: "doc", ref: "docs/integration/architecture-federation-pass-2026-08-28.md" },
    ],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.capability-permission-boundary",
    name: "Capability and permission boundary",
    version: "1.0.0",
    category: "authority",
    requirement:
      "Access is granted per capability and per tenant, deny-by-default, with the least privilege that the specific operation requires.",
    evidenceRefs: ["scar.capability-boundary"],
    provenance: [ev("src/modules/integration"), ev("src/modules/permissions")],
    authority: AUTHORITY,
    maturity: "validated",
    reversibility: k("Capabilities are revocable per tenant without schema change.", ev("src/modules/integration")),
    verificationReceipts: ["src/modules/integration"],
    equivalence: NO_EQUIVALENCE,
    implementationLinks: [
      { kind: "module", ref: "src/modules/permissions" },
      { kind: "module", ref: "src/modules/integration" },
    ],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [],
  },
  {
    id: "pattern.daodecimal-equivalence",
    name: "Daodecimal equivalence mapping",
    version: "0.1.0",
    category: "relationship",
    requirement:
      "Patterns carry cross-system equivalence references so the same requirement can be recognised under another vocabulary.",
    evidenceRefs: ["scar.fabricated-vocabulary"],
    provenance: [dec("docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md")],
    authority: AUTHORITY,
    maturity: "candidate",
    reversibility: u("not-yet-declared", "No implementation exists, so no rollback path is defined."),
    verificationReceipts: [],
    equivalence: u<readonly string[]>(
      "cannot-locate",
      "No Daodecimal mapping table exists in this repository; the vocabulary is referenced only in the continuation manifest.",
    ),
    implementationLinks: [],
    lineage: NO_LINEAGE,
    publication: LIBRARY_PUBLICATION,
    uncertainty: [
      "Whether Daodecimal is a numbering scheme, an equivalence algebra or a naming convention is unresolved in-repo.",
    ],
  },
];

// ── Open questions / deferred ────────────────────────────────────────────

export interface LibraryOpenQuestion {
  id: string;
  question: string;
  status: "open" | "deferred";
  note: string;
}

export const LIBRARY_OPEN_QUESTIONS: readonly LibraryOpenQuestion[] = [
  {
    id: "q.corpus-mount",
    question: "Where does the doctoral provenance corpus get mounted, and by whom?",
    status: "open",
    note: "The DOCX is not in this repository. Until it is, no pattern may cite it as its source.",
  },
  {
    id: "q.durable-contributions",
    question: "Does contribution to the library need durable state (and therefore a table)?",
    status: "open",
    note: "v0 is a typed code registry. A migration is justified only when contributions must outlive a deploy.",
  },
  {
    id: "q.daodecimal",
    question: "What is Daodecimal, precisely, and does an equivalence mapping already exist elsewhere?",
    status: "open",
    note: "Typed as cannot-locate rather than invented.",
  },
  {
    id: "q.founders-hub",
    question: "Founder's Hub inside Atlas — private operator projection.",
    status: "deferred",
    note: "Recorded only. Never on the public unauthenticated surface. Not implemented in this pass.",
  },
  {
    id: "q.founders-compass",
    question: "Founder's Compass (2429f7fa-3f0f-40b1-89d1-365074876afa) consuming AtlasSnapshotAdapter/v1.",
    status: "deferred",
    note: "Recorded only. A separate read-only consumer, not a truth store. Not implemented in this pass.",
  },
  {
    id: "q.founder-mode-hub",
    question: "Founder-mode Software Hub — permissioned projection over the same Software Hub truth.",
    status: "deferred",
    note: "Recorded only. A filter, never a second database. Not implemented in this pass.",
  },
];

// ── Invariants ───────────────────────────────────────────────────────────

export interface LibraryViolation {
  subject: string;
  rule: string;
  detail: string;
}

export function validateLibrary(
  patterns: readonly LibraryPattern[] = LIBRARY_PATTERNS,
  evidence: readonly ScarTissueEvidence[] = SCAR_TISSUE,
): LibraryViolation[] {
  const v: LibraryViolation[] = [];
  const fail = (subject: string, rule: string, detail: string) => v.push({ subject, rule, detail });
  const evidenceIds = new Set(evidence.map((e) => e.id));
  const patternIds = new Set(patterns.map((p) => p.id));
  const seen = new Set<string>();

  for (const e of evidence) {
    if (e.standing !== "source_evidence") {
      fail(e.id, "evidence-standing", "Evidence may only hold source_evidence standing.");
    }
    if (e.provenance.length === 0) fail(e.id, "evidence-provenance", "Evidence must cite at least one source.");
  }

  for (const p of patterns) {
    if (seen.has(p.id)) fail(p.id, "identity", "Duplicate pattern id.");
    seen.add(p.id);

    if (p.evidenceRefs.length === 0) {
      fail(p.id, "evidence-required", "A promoted pattern must reference the evidence it came from.");
    }
    for (const ref of p.evidenceRefs) {
      if (!evidenceIds.has(ref)) fail(p.id, "evidence-required", `Unknown evidence reference "${ref}".`);
    }

    if (p.authority.implementationLinksGrantAuthority !== false) {
      fail(p.id, "no-authority", "Implementation links must never grant authority.");
    }

    if (p.maturity === "validated" && p.verificationReceipts.length === 0) {
      fail(p.id, "verification", "Validated standing requires at least one verification receipt.");
    }
    if (p.maturity === "validated" && p.reversibility.kind === "unknown") {
      fail(p.id, "reversibility", "Validated standing requires a declared reversibility path.");
    }
    if (p.maturity !== "candidate" && p.implementationLinks.length === 0 && p.maturity !== "superseded") {
      fail(p.id, "implementation", `Maturity "${p.maturity}" requires at least one implementation link.`);
    }

    for (const ref of [...p.lineage.supersedes, ...p.lineage.refines, ...p.lineage.retracts]) {
      if (!patternIds.has(ref)) fail(p.id, "lineage", `Lineage references unknown pattern "${ref}".`);
      if (ref === p.id) fail(p.id, "lineage", "A pattern cannot supersede itself.");
    }
    for (const superseded of p.lineage.supersedes) {
      const target = patterns.find((x) => x.id === superseded);
      if (target && target.maturity !== "superseded") {
        fail(p.id, "lineage", `Superseded pattern "${superseded}" must retain superseded standing, not be deleted.`);
      }
    }

    if (p.publication.intent === "public" && p.publication.availability === "published") {
      fail(p.id, "publication", "Nothing in this library is published; availability must remain internal.");
    }
    if (p.publication.impliesUnauthenticatedExposure !== false) {
      fail(p.id, "publication", "Public intent must never imply unauthenticated exposure.");
    }
    if (p.publication.publicArtifact.kind === "known") {
      fail(p.id, "publication", "No public package or repository exists; a named artifact would be fabricated.");
    }
  }

  for (const proj of EVIDENCE_PROJECTIONS) {
    if (proj.role !== "versioned_evidence_projection") {
      fail(proj.id, "truth-owner", "A corpus is a projection, never a truth owner.");
    }
    if (proj.truthOwner === proj.title) fail(proj.id, "truth-owner", "A projection cannot own itself.");
  }

  return v;
}

// ── Traceability ─────────────────────────────────────────────────────────

export function patternsForEvidence(evidenceId: string): readonly LibraryPattern[] {
  return LIBRARY_PATTERNS.filter((p) => p.evidenceRefs.includes(evidenceId));
}

export function evidenceForPattern(patternId: string): readonly ScarTissueEvidence[] {
  const p = LIBRARY_PATTERNS.find((x) => x.id === patternId);
  if (!p) return [];
  return SCAR_TISSUE.filter((e) => p.evidenceRefs.includes(e.id));
}

/** implementation ref -> patterns that claim it. Substring-safe, prefix match. */
export function patternsForImplementation(ref: string): readonly LibraryPattern[] {
  return LIBRARY_PATTERNS.filter((p) =>
    p.implementationLinks.some((l) => l.ref === ref || ref.startsWith(l.ref) || l.ref.startsWith(ref)),
  );
}

export function libraryCounts() {
  const byMaturity = LIBRARY_MATURITIES.reduce<Record<LibraryMaturity, number>>(
    (acc, m) => {
      acc[m] = LIBRARY_PATTERNS.filter((p) => p.maturity === m).length;
      return acc;
    },
    { observed: 0, candidate: 0, validated: 0, superseded: 0 },
  );
  return {
    patterns: LIBRARY_PATTERNS.length,
    evidence: SCAR_TISSUE.length,
    byMaturity,
    unpromotedEvidence: SCAR_TISSUE.filter((e) => patternsForEvidence(e.id).length === 0).length,
  };
}
