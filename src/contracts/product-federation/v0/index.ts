// ProductFederationContract/v0 — the generic, declarative federation contract.
//
// WHAT THIS IS
//   A versioned way to declare that one software identity exists in one or more
//   embodiments — standalone depth, an Atlas nested projection, or neither yet —
//   without those embodiments becoming two truths.
//
// WHAT THIS IS NOT
//   Not a database, not a runtime authority layer, not a replacement for
//   AtlasHostContract/v1. AtlasHostContract/v1 is a NARROW GUEST CAPABILITY
//   SEAM (identity, storage, provenance objects handed to a running guest).
//   This contract is the DECLARATION ABOUT such a seam: which product, which
//   embodiment, which truth owner, which edge state, with what evidence.
//   A declaration referencing `AtlasHostContract/v1` neither creates nor
//   weakens that seam.
//
// Typed absence is reused from the Software Hub ontology rather than
// re-invented, so "unknown" means the same thing everywhere in Atlas.

import { k, u, type AbsenceKind, type Field } from "@/modules/software/types";
import { ATLAS_HOST_CONTRACT } from "@/contracts/atlas-host-contract.v1";
import { HUMAN_AGENCY_EVIDENCE_CONTRACT } from "./human-agency-evidence";

export const PRODUCT_FEDERATION_CONTRACT = "ProductFederationContract/v0" as const;

export { k as declared, u as absent };
export type { AbsenceKind, Field };

/** How a software identity currently exists across embodiments. */
export type EmbodimentState =
  | "standalone_only"
  | "nested_only"
  | "dual_embodiment"
  | "fused_pending_extraction"
  | "prototype"
  | "historical"
  | "tooling"
  | "declared_planned";

export const EMBODIMENT_STATES = [
  "standalone_only",
  "nested_only",
  "dual_embodiment",
  "fused_pending_extraction",
  "prototype",
  "historical",
  "tooling",
  "declared_planned",
] as const satisfies readonly EmbodimentState[];

/** The observed condition of a connection. Never inferred from intent. */
export type EdgeState =
  | "declared"
  | "implemented"
  | "tested"
  | "degraded"
  | "unavailable"
  | "unknown";

export const EDGE_STATES = [
  "declared",
  "implemented",
  "tested",
  "degraded",
  "unavailable",
  "unknown",
] as const satisfies readonly EdgeState[];

/** What kind of thing this identity is inside the account topology. */
export type FederationClassification =
  | "federation_host"
  | "deep_product_holon"
  | "domain_hub"
  | "specialisation"
  | "operator_tool"
  | "prototype_lineage"
  | "historical_artifact"
  | "tooling"
  /**
   * A library or research programme: reusable knowledge with its own standing
   * vocabulary. Not a deep product — it ships no user-facing domain — and not
   * tooling, because its output is doctrine-grade patterns rather than scripts.
   */
  | "research_programme";

/** Classifications that must never present as a live deep product. */
export const NON_PRODUCT_CLASSIFICATIONS: readonly FederationClassification[] = [
  "prototype_lineage",
  "historical_artifact",
  "tooling",
];

export type ReleaseStatus =
  | "published"
  | "preview"
  | "internal"
  | "frozen"
  | "not_released"
  | "unknown";

/**
 * Verbs a federation edge may carry. Deliberately narrow: reading, observing
 * and proposing. There is no `write`, `admin` or `own` — a connection is not
 * an authority grant, so the vocabulary cannot express one.
 */
export type FederationVerb = "read" | "observe" | "propose" | "host";

export const FEDERATION_VERBS: readonly FederationVerb[] = ["read", "observe", "propose", "host"];

export interface FederationCapability {
  verb: FederationVerb;
  /** Narrow scope string, e.g. "knowledge.feng_shui", "identity.principal". */
  scope: string;
  note?: string;
}

/** Where a connection's claim comes from. Empty means the claim is unevidenced. */
export interface FederationEvidence {
  /** Repo path, test name, doc path or commit. */
  source: string;
  kind: "code" | "test" | "doc" | "runtime" | "human";
}

export interface EmbodimentRef {
  state: EdgeState;
  /** Entry point: URL, route, package or repository. Absent is first-class. */
  entry: Field<string>;
  /** Contract or seam this embodiment speaks, if any. */
  contract: Field<string>;
  evidence: readonly FederationEvidence[];
  note?: string;
}

/**
 * Who owns the canonical state. Exactly one owner per identity. `atlas` is
 * only legitimate for Atlas-owned identities; a guest product owning its own
 * truth is the normal case.
 */
export type TruthOwner = "atlas" | "product" | "external" | "unresolved";

export const HUMAN_AGENCY_BOUNDARY_CONTRACT = "HumanAgencyBoundary/v1" as const;

/**
 * Additive stewardship constraint for federation edges.
 *
 * This does not assert a storage implementation or create a new registry.
 * It makes human agency inspectable at the same boundary where connection,
 * truth ownership and authority are already declared.
 */
export interface HumanAgencyBoundary {
  readonly contract: typeof HUMAN_AGENCY_BOUNDARY_CONTRACT;
  /** Evidence packet products use to prove these guarantees rather than merely repeat them. */
  readonly evidenceContract: typeof HUMAN_AGENCY_EVIDENCE_CONTRACT;
  readonly requiresPersonalDataControl: true;
  readonly requiresPortableExit: true;
  readonly requiresProviderChoice: true;
  readonly observedBehaviorGrantsAuthority: false;
  readonly requiresCognitiveLiberty: true;
  readonly requiresPurposeBoundPersonalization: true;
}

export interface AuthorityBoundary {
  /**
   * Structurally pinned false. A federation edge is a channel, never a grant.
   * Kept as a field so the invariant is inspectable, not merely implied.
   */
  grantsAuthority: false;
  /** Optional additive agency contract. Legacy v0 declarations remain readable. */
  humanAgency?: HumanAgencyBoundary;
  /** What Atlas may NOT do to this product, stated plainly. */
  atlasMayNot: readonly string[];
  /** What the product may NOT do to Atlas. */
  productMayNot: readonly string[];
}

export interface ProvenanceContract {
  /** How records crossing the edge are attributed. */
  attribution: Field<string>;
  /** Pseudonymous-only crossing is the default; state deviations explicitly. */
  pseudonymousOnly: boolean;
  /** Prior claims this declaration supersedes; history is preserved, not erased. */
  supersedes: readonly string[];
}

export interface EventHandoffContract {
  /** Declared event/handoff contracts, e.g. "atlas-event/v1". */
  contracts: readonly string[];
  direction: "none" | "inbound" | "outbound" | "bidirectional";
  idempotency: Field<string>;
}

export interface ProductFederationDeclaration {
  readonly contract: typeof PRODUCT_FEDERATION_CONTRACT;
  /** Stable software identity slug. Survives project renames. */
  readonly softwareId: string;
  readonly displayName: string;
  /** Lovable project id when one exists. Absent for uncreated embodiments. */
  readonly lovableProjectId: Field<string>;
  readonly classification: FederationClassification;
  readonly embodimentState: EmbodimentState;
  readonly canonicalTruthOwner: TruthOwner;
  readonly truthOwnerNote: Field<string>;
  /** Standalone depth: its own repo/release/domain model. */
  readonly standalone: EmbodimentRef;
  /** Atlas nested presence: a bounded projection or mount. */
  readonly atlasMount: EmbodimentRef;
  readonly capabilitiesOffered: readonly FederationCapability[];
  readonly capabilitiesConsumed: readonly FederationCapability[];
  readonly sharedServicesConsumed: readonly string[];
  readonly authority: AuthorityBoundary;
  readonly provenance: ProvenanceContract;
  readonly eventHandoff: EventHandoffContract;
  readonly health: Field<string>;
  readonly compatibility: Field<string>;
  readonly releaseStatus: ReleaseStatus;
  /** Predecessors and ancestors. Lineage is not equivalence. */
  readonly lineage: readonly string[];
  /** Open uncertainty. Never resolved by inference. */
  readonly uncertainty: readonly string[];
  readonly notes?: string;
}

// ── Invariants ───────────────────────────────────────────────────────────

export interface FederationViolation {
  softwareId: string;
  rule: string;
  detail: string;
}

const STANDALONE_REQUIRED: readonly EmbodimentState[] = ["standalone_only", "dual_embodiment"];
const STANDALONE_ABSENCE_OK: readonly EmbodimentState[] = [
  "nested_only",
  "fused_pending_extraction",
  "declared_planned",
  "historical",
  "prototype",
  "tooling",
];

function isPresent(ref: EmbodimentRef): boolean {
  return ref.state === "implemented" || ref.state === "tested" || ref.state === "degraded";
}

/**
 * Executable invariants. Returns every violation rather than throwing on the
 * first, so a topology audit reads as a list of findings.
 */
export function validateFederationDeclaration(
  d: ProductFederationDeclaration,
): FederationViolation[] {
  const v: FederationViolation[] = [];
  const fail = (rule: string, detail: string) =>
    v.push({ softwareId: d.softwareId, rule, detail });

  if (d.contract !== PRODUCT_FEDERATION_CONTRACT) {
    fail("contract-version", `Unexpected contract tag: ${String(d.contract)}`);
  }
  if (!d.softwareId.trim()) fail("identity", "softwareId must be a stable non-empty slug.");

  // 1. Nested presence does not create a second source of truth.
  if (d.canonicalTruthOwner === "atlas" && d.classification === "deep_product_holon") {
    fail(
      "single-truth",
      "A deep product holon cannot declare Atlas as canonical truth owner; its nested presence would become a second truth.",
    );
  }
  if (isPresent(d.standalone) && isPresent(d.atlasMount) && d.canonicalTruthOwner === "unresolved") {
    // Unresolved is honest, but it must be visible as uncertainty.
    if (d.uncertainty.length === 0) {
      fail(
        "single-truth",
        "Two live embodiments with an unresolved truth owner must record the unresolved review as uncertainty.",
      );
    }
  }

  // 2. Connection does not grant authority.
  if (d.authority.grantsAuthority !== false) {
    fail("no-authority", "grantsAuthority must be false; a connection is a channel, not a grant.");
  }

  // 2a. Human agency is a stewardship constraint on the edge. Legacy v0
  // declarations may omit the additive extension; declared extensions fail
  // closed if any guarantee is weakened.
  if (d.authority.humanAgency) {
    const a = d.authority.humanAgency;
    if (a.contract !== HUMAN_AGENCY_BOUNDARY_CONTRACT) {
      fail("human-agency", `Unexpected human-agency contract tag: ${String(a.contract)}`);
    }
    if (a.evidenceContract !== HUMAN_AGENCY_EVIDENCE_CONTRACT) {
      fail(
        "human-agency",
        `Unexpected human-agency evidence contract tag: ${String(a.evidenceContract)}`,
      );
    }
    if (
      a.requiresPersonalDataControl !== true ||
      a.requiresPortableExit !== true ||
      a.requiresProviderChoice !== true ||
      a.requiresCognitiveLiberty !== true ||
      a.requiresPurposeBoundPersonalization !== true
    ) {
      fail(
        "human-agency",
        "Federation must preserve personal-data control, portable exit, provider choice, cognitive liberty and purpose-bound personalisation.",
      );
    }
    if (a.observedBehaviorGrantsAuthority !== false) {
      fail(
        "human-agency",
        "Observed behaviour or engagement cannot silently become authority, consent or present-tense intent.",
      );
    }
  }
  for (const cap of [...d.capabilitiesOffered, ...d.capabilitiesConsumed]) {
    if (!FEDERATION_VERBS.includes(cap.verb)) {
      fail("no-authority", `Capability verb "${cap.verb}" is outside the narrow federation vocabulary.`);
    }
    if (!cap.scope.trim()) fail("no-authority", "Capability scope must be explicit, never blanket.");
  }

  // 3. Standalone absence validity.
  if (d.standalone.entry.kind === "unknown" && STANDALONE_REQUIRED.includes(d.embodimentState)) {
    fail(
      "standalone-presence",
      `Embodiment state "${d.embodimentState}" requires a declared standalone entry.`,
    );
  }
  if (
    d.standalone.entry.kind === "unknown" &&
    !STANDALONE_ABSENCE_OK.includes(d.embodimentState) &&
    !STANDALONE_REQUIRED.includes(d.embodimentState)
  ) {
    fail("standalone-presence", `Standalone absence is not classified for "${d.embodimentState}".`);
  }

  // 4. A live Atlas mount needs identity, truth owner and contract.
  if (d.atlasMount.state === "implemented" || d.atlasMount.state === "tested") {
    if (d.canonicalTruthOwner === "unresolved" && d.uncertainty.length === 0) {
      fail("mount-identity", "A live Atlas mount requires a declared truth owner or recorded uncertainty.");
    }
    if (d.atlasMount.contract.kind === "unknown") {
      fail("mount-identity", "A live Atlas mount must name the contract it speaks.");
    }
    if (d.atlasMount.evidence.length === 0) {
      fail("mount-identity", "A live Atlas mount must carry at least one evidence reference.");
    }
  }

  // 5. Unknown remains unknown; it is never inferred from intent.
  for (const [name, ref] of [
    ["standalone", d.standalone],
    ["atlasMount", d.atlasMount],
  ] as const) {
    if (ref.state === "unknown" && ref.evidence.length > 0) {
      fail(
        "unknown-stays-unknown",
        `${name} is marked unknown but carries evidence; classify the evidence or drop the unknown.`,
      );
    }
    if ((ref.state === "implemented" || ref.state === "tested") && ref.evidence.length === 0) {
      fail("unknown-stays-unknown", `${name} claims "${ref.state}" without evidence.`);
    }
    if (ref.state === "unknown" && !ref.note) {
      fail("unknown-stays-unknown", `${name} unknown state must say what is not known.`);
    }
  }

  // 6. Historical / prototype / tooling cannot masquerade as live deep products.
  if (NON_PRODUCT_CLASSIFICATIONS.includes(d.classification)) {
    if (d.embodimentState === "dual_embodiment") {
      fail("no-masquerade", `${d.classification} cannot claim dual embodiment.`);
    }
    if (d.releaseStatus === "published") {
      fail("no-masquerade", `${d.classification} cannot be declared published.`);
    }
    if (d.atlasMount.state === "tested" && d.classification === "historical_artifact") {
      fail("no-masquerade", "A historical artifact cannot hold a tested runtime mount.");
    }
  }

  // 7. Cross-boundary provenance stays pseudonymous unless explicitly excepted.
  if (!d.provenance.pseudonymousOnly && d.uncertainty.length === 0) {
    fail("privacy", "Non-pseudonymous crossing must be justified as recorded uncertainty.");
  }

  return v;
}

export function validateFederationSet(
  declarations: readonly ProductFederationDeclaration[],
): FederationViolation[] {
  const seen = new Set<string>();
  const out: FederationViolation[] = [];
  for (const d of declarations) {
    if (seen.has(d.softwareId)) {
      out.push({ softwareId: d.softwareId, rule: "identity", detail: "Duplicate softwareId." });
    }
    seen.add(d.softwareId);
    out.push(...validateFederationDeclaration(d));
  }
  return out;
}

/** Convenience: the guest seam this contract may reference, never replace. */
export const RELATED_CONTRACTS = {
  atlasHost: ATLAS_HOST_CONTRACT,
  atlasEntity: "atlas-entity/v1",
  atlasEvent: "atlas-event/v1",
  atlasKnowledge: "atlas-knowledge/v1",
  atlasAuthority: "atlas-authority/v1",
} as const;

export * from "./human-agency-evidence";
export * from "./atlas-provider";
