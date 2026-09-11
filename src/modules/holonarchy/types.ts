// Holonarchy reconciliation — declarative types.
//
// ObservedHolonCapabilityGraphSnapshot (human-facing: "Canonical Holon +
// Capability Graph"). Inspection only. Nothing here creates storage,
// permissions, events, authority or canonical status. See DOCTRINE.md.
//
// Typed absence is REUSED from the Software Hub ontology (`Field`, `AbsenceKind`).
// A second absence language is forbidden; `deferred` / `unknown` / `candidate` /
// `provisional` are STANDING, not absence.

import type { AbsenceKind, Field, ProvenanceRef } from "@/modules/software/types";
import { k, u } from "@/modules/software/types";

export type { AbsenceKind, Field, ProvenanceRef };
export { k as declared, u as absent };

export const SNAPSHOT_NAME = "ObservedHolonCapabilityGraphSnapshot" as const;
export const SNAPSHOT_VERSION = "v0.1" as const;

/** Evidence pointer. A path, doctrine file, contract, test or record. */
export interface EvidenceRef {
  id: string;
  source: string;
  note: string;
  confidence: ProvenanceRef["confidence"];
}

/** Four Architectural Layers discriminator (mem/doctrine/four-layers.md) + unresolved. */
export type ArchitecturalLayer =
  | "reality"
  | "policy"
  | "projection"
  | "implementation"
  | "unresolved";

/** Epistemic standing. Distinct from absence. */
export type EpistemicStanding =
  | "established"
  | "provisional"
  | "candidate"
  | "deferred"
  | "unresolved_but_guarded"
  | "contradicted"
  | "superseded"
  | "unknown";

export type SubjectClassification =
  | "holon"
  | "capability"
  | "service"
  | "policy"
  | "projection"
  | "implementation"
  | "protocol"
  | "agent_class"
  | "research_programme"
  | "product"
  | "federation_host"
  | "domain_hub"
  | "operator_tool"
  | "historical_identity"
  | "prototype"
  | "unresolved";

/** Everything enters reconciliation as a subject. Holon status must be earned. */
export interface ArchitectureSubject {
  id: string;
  name: string;
  currentClassification: SubjectClassification;
  possibleClassifications: SubjectClassification[];
  layer: ArchitecturalLayer;
  standing: EpistemicStanding;
  evidence: EvidenceRef[];
  contradictions: string[];
  unresolvedQuestions: string[];
  /** Set only when the evidence bar for promotion to a HolonRecord is met. */
  promotedToHolon: boolean;
}

export type RelationshipType =
  | "WHOLE_PART"
  | "PEER"
  | "CROSS_SCALE"
  | "STEWARDS"
  | "DEPENDS_ON"
  | "OBSERVES"
  | "RELATES_TO"
  | "OWNS_TRUTH_FOR"
  | "FEDERATES_WITH"
  | "EMBODIES"
  | "PROJECTS"
  | "PROVIDES_CAPABILITY"
  | "CONSUMES_CAPABILITY"
  | "DELEGATES_CAPABILITY"
  | "DERIVED_FROM"
  | "PRECEDES"
  | "SUCCEEDS"
  | "SUPERSEDES"
  | "CONTRADICTS";

/** A connection is a channel. It is never, by itself, an authority grant. */
export type AuthorityGrant = { kind: "none" } | { kind: "explicit"; authorityRef: string };

export interface Relationship {
  id: string;
  from: string;
  type: RelationshipType;
  to: string;
  standing: EpistemicStanding;
  provenanceRefs: string[];
  authorityGrant: AuthorityGrant;
  validFrom: Field<string>;
  validUntil: Field<string>;
  uncertainty: string[];
}

export interface Boundary {
  inside: string[];
  outside: string[];
  unresolved: string[];
}

export interface Continuity {
  origin: Field<string>;
  predecessors: string[];
  successors: string[];
  lineage: string[];
  continuityHorizon: Field<string>;
}

export interface TruthOwnership {
  canonicalTruthOwner: Field<string>;
  truthOwnerEvidence: string[];
}

export interface HolonRecord {
  id: string;
  name: string;
  /** Reference to the identity subject; identity is never derived from a folder. */
  identityRef: string;
  purpose: string;
  architecturalStanding: ArchitecturalLayer;
  epistemicStanding: EpistemicStanding;
  boundary: Boundary;
  /** Role relations stay separate — no cross-role inference (identity-ontology.ts). */
  stewardshipRelations: string[];
  provenanceRelations: string[];
  legalAssetRelations: string[];
  continuity: Continuity;
  truth: TruthOwnership;
  relationships: string[];
  capabilitiesOffered: string[];
  capabilitiesConsumed: string[];
  capabilitiesDelegated: string[];
  embodiments: string[];
  perspectives: string[];
  provenanceRefs: string[];
  contradictions: string[];
  unresolvedQuestions: string[];
}

export type AuthorityClass =
  | "observational"
  | "advisory"
  | "propositional"
  | "transactional"
  | "delegated"
  | "administrative"
  | "unresolved";

export interface Capability {
  id: string;
  name: string;
  /** Owner holon id, or an explicitly typed stewardship absence. Never blank. */
  ownerHolon: Field<string>;
  purpose: string;
  verbs: string[];
  inputs: string[];
  outputs: string[];
  prerequisites: string[];
  requiredPermissions: string[];
  authorityClass: AuthorityClass;
  purposeEnvelope: string;
  timeEnvelope: Field<string>;
  jurisdictionEnvelope: Field<string>;
  consentRequirements: string[];
  epistemicRequirements: string[];
  provenanceRequirements: string[];
  resourceRequirements: string[];
  consequenceBoundary: string[];
  offeredTo: string[];
  consumedBy: string[];
  embodiments: string[];
  serviceExpressions: string[];
  commercialStanding: CommercialStanding[];
  evidence: EvidenceRef[];
  contradictions: string[];
  uncertainty: string[];
}

export type EmbodimentType =
  | "hub"
  | "standalone_product"
  | "nested_product"
  | "api"
  | "sdk"
  | "protocol"
  | "overlay"
  | "integration"
  | "semantic_surface"
  | "human_service"
  | "research_service"
  | "educational_service"
  | "media_service"
  | "delegated_interface"
  | "other";

export type CommercialModel =
  | "free"
  | "bundled"
  | "subscription"
  | "usage_based"
  | "licence"
  | "implementation_fee"
  | "transaction_fee"
  | "enterprise_contract"
  | "research_funding"
  | "public_good"
  | "unresolved";

/** Eligibility only. Never an offering, never a commitment. */
export interface CommercialStanding {
  embodimentType: EmbodimentType;
  model: CommercialModel;
  eligible: boolean;
  /** Which of the eight eligibility conditions are not yet satisfied. */
  blockers: string[];
  note: string;
}

export interface ServiceExpression {
  id: string;
  capabilityRef: string;
  providerHolon: string;
  consumerClass: string;
  purpose: string;
  scope: string;
  permissionEnvelope: string;
  timeEnvelope: Field<string>;
  jurisdiction: Field<string>;
  embodimentType: EmbodimentType;
  commercialModel: CommercialModel;
  truthOwner: string;
  eventContracts: string[];
  provenanceContract: Field<string>;
  authorityBoundary: string;
  health: "observed" | "declared" | "degraded" | "unavailable" | "unknown";
  releaseStanding: "live" | "internal" | "declared" | "planned" | "historical" | "unknown";
  evidence: EvidenceRef[];
}

export type ClaimStanding =
  | "accepted"
  | "provisional"
  | "candidate"
  | "contradicted"
  | "deferred"
  | "rejected"
  | "superseded"
  | "unresolved";

export type ImplementationAuthority =
  | "none"
  | "inspection_only"
  | "migration_allowed"
  | "runtime_allowed";

export interface ReconciliationClaim {
  id: string;
  statement: string;
  subjects: string[];
  claimedLayer: ArchitecturalLayer;
  standing: ClaimStanding;
  evidenceFor: EvidenceRef[];
  evidenceAgainst: EvidenceRef[];
  contradictions: string[];
  priorClaims: string[];
  supersedes: string[];
  mustNotBeSupersededBy: string[];
  consequenceIfWrong: string;
  implementationAuthority: ImplementationAuthority;
  resolutionConditions: string[];
  steward: Field<string>;
  timestamp: string;
  notes: string;
}

export const CONTRADICTION_KINDS = [
  "DUPLICATED_TRUTH",
  "UNOWNED_TRUTH",
  "UNKNOWN_TRUTH_OWNER",
  "IMPLICIT_AUTHORITY",
  "CAPABILITY_WITHOUT_STEWARD",
  "SERVICE_WITHOUT_CAPABILITY",
  "PRODUCT_WITHOUT_IDENTITY",
  "IDENTITY_WITHOUT_CONTINUITY",
  "HUB_ASSUMED_AS_UNIVERSAL_PARENT",
  "IMPLEMENTATION_PRETENDING_TO_BE_DOCTRINE",
  "PROJECTION_PRETENDING_TO_BE_REALITY",
  "LOST_WHOLE_PART_RELATIONSHIP",
  "CROSS_SCALE_RELATIONSHIP_FORCED_INTO_TREE",
  "PERSPECTIVE_MODEL_FLATTENED",
  "COMMERCIAL_SURFACE_OWNS_SHADOW_REGISTRY",
  "CONNECTION_INTERPRETED_AS_PERMISSION",
  "UNKNOWN_ERASED_INSTEAD_OF_TYPED",
  "PROVENANCE_MISSING",
  "CONTRADICTORY_PROVENANCE",
  "LINEAGE_CONFUSED_WITH_IDENTITY",
  "EMBODIMENT_CONFUSED_WITH_TRUTH_OWNER",
  "DUPLICATED_ONTOLOGY_VOCABULARY",
  "INCOMPATIBLE_PRIMITIVE_SET",
] as const;

export type ContradictionKind = (typeof CONTRADICTION_KINDS)[number];

/** Ranking axes, most consequential first. Scores are 0–3, evidence-based. */
export interface ContradictionRanking {
  constitutional: number;
  authority: number;
  truthDuplication: number;
  continuityLoss: number;
  commercial: number;
  implementationCost: number;
}

export interface ContradictionEntry {
  id: string;
  kind: ContradictionKind;
  subjects: string[];
  statement: string;
  detectedBy: "declared" | "derived";
  evidence: EvidenceRef[];
  ranking: ContradictionRanking;
  claimRefs: string[];
  resolutionConditions: string[];
}

export type MigrationClassification =
  | "KEEP"
  | "GENERALISE"
  | "DEMOTE_TO_PROJECTION"
  | "EXTRACT"
  | "FEDERATE"
  | "MERGE"
  | "SPLIT"
  | "RENAME"
  | "RECONCILE"
  | "DEFER"
  | "REMOVE_IMPLEMENTATION_ONLY"
  | "DO_NOT_TOUCH";

export interface MigrationItem {
  id: string;
  classification: MigrationClassification;
  subjects: string[];
  whatChanges: string;
  why: string;
  evidence: EvidenceRef[];
  architecturalLayerAffected: ArchitecturalLayer;
  truthOwnerBefore: Field<string>;
  truthOwnerAfter: Field<string>;
  backwardsCompatibility: string;
  dependencies: string[];
  runtimeRisk: "none" | "low" | "medium" | "high";
  rollbackStrategy: string;
  unresolvedQuestions: string[];
  implementationAuthority: ImplementationAuthority;
}

export interface ProjectionNode {
  id: string;
  label: string;
  detail: string;
  children: ProjectionNode[];
}

export interface ProjectionView {
  id: string;
  name: string;
  /** The lens applied. A projection never claims to be the whole graph. */
  lens: string;
  caveat: string;
  roots: ProjectionNode[];
}

export interface UnresolvedQuestion {
  id: string;
  subjects: string[];
  question: string;
  whyUnresolved: string;
  resolvesWhen: string;
}

export interface HolonarchySnapshot {
  name: typeof SNAPSHOT_NAME;
  version: typeof SNAPSHOT_VERSION;
  generatedFrom: string[];
  subjects: ArchitectureSubject[];
  holons: HolonRecord[];
  relationships: Relationship[];
  capabilities: Capability[];
  services: ServiceExpression[];
  ledger: ReconciliationClaim[];
  contradictions: ContradictionEntry[];
  migration: MigrationItem[];
  unresolvedQuestions: UnresolvedQuestion[];
}
