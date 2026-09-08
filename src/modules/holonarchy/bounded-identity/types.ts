// Part Four-A — bounded-identity PROJECTION (not a new primitive).
//
// HolonCore v0.1 is a bounded, derived projection over concepts that already
// exist and remain canonical: identity (HolonRecord / ArchitectureSubject /
// HubCore), parent/founder and genealogy-provenance, stewardship, legal or
// resource ownership, relationships and capabilities. It does NOT supersede,
// replace or outrank the existing Holon framework, HubCore, or
// mem/doctrine/identity-parentage-stewardship-ownership.md, and it introduces
// no new constitutional primitive. Where those sources keep roles apart, this
// projection keeps them apart too.
//
// It states what a bounded identity can be READ AS without reference to Hub.
// It is a derived view, not storage: nothing here creates a table,
// a registry, an event, a permission or a production record. Every instance is
// DERIVED at call time from already-canonical sources (HubCore, HolonRecord,
// ArchitectureSubject) and is discarded when the caller stops holding it.
//
// `HolonCore` is a new name in this repository: no prior symbol, type, route,
// table or test uses it (verified by search before authoring).

import type { AuthorityClass, EpistemicStanding, Field } from "../types";

export const HOLON_CORE_NAME = "HolonCore" as const;

/** Explicit standing: a projection over existing concepts, never a primitive. */
export const HOLON_CORE_STANDING =
  "bounded projection over existing identity / parentage / stewardship / provenance / ownership / relationship / capability concepts — not a new primitive, supersedes nothing" as const;
export const HOLON_CORE_VERSION = "v0.1" as const;

/** Explicit non-production label carried by every derived projection. */
export const NOT_IMPLEMENTED_LABEL =
  "PROPOSED CONSTITUTIONAL CONTRACT — NOT IMPLEMENTED IN PRODUCTION" as const;

/**
 * Identity kinds observed in the repository. `hub` is one of them, never the
 * ancestor of the others.
 */
export type BoundedIdentityKind =
  | "hub"
  | "federation_host"
  | "product"
  | "protocol"
  | "organisation"
  | "agent_class"
  | "research_programme"
  | "perspective"
  | "unresolved";

export interface HolonCoreBoundary {
  inside: string[];
  outside: string[];
  unresolved: string[];
}

export interface HolonCoreContinuity {
  /** How long continuity must survive; typed absence when undeclared. */
  horizon: Field<string>;
  /** Lineage by reference. Lineage is never identity. */
  lineage: string[];
}

/**
 * What an identity may do, as already classified by the capability graph.
 * A HolonCore never widens this: derivation copies, it does not grant.
 */
/**
 * `none` is not an authority class in the capability graph — it is the explicit
 * statement that no capability is evidenced, so no authority (observational,
 * advisory, delegated or otherwise) may be inferred.
 */
export type HolonCoreAuthorityClass = AuthorityClass | "none";

export interface HolonCoreAuthority {
  authorityClass: HolonCoreAuthorityClass;
  /** Capability ids already offered by the canonical source. Referenced only. */
  capabilityRefs: string[];
  /** Stated ceiling. Derivation may not raise it. */
  note: string;
}

/**
 * The neutral constitutional minimum for a bounded identity.
 *
 * Every field below is supported by existing repository evidence. No field
 * exists because it looked elegant, and no field requires Hub ancestry.
 */
export interface HolonCore {
  /** Stable identity reference into the canonical source. Never a new id. */
  identityRef: string;
  name: string;
  identityKind: BoundedIdentityKind;
  boundary: HolonCoreBoundary;
  continuity: HolonCoreContinuity;
  /** Responsibility relationship, or a typed stewardship absence. */
  stewardship: Field<string>;
  /** Role relations kept separate; never inferred from one another. */
  stewardshipRelationRefs: string[];
  /** Genealogy / parent / founder provenance relations. */
  provenanceRelationRefs: string[];
  /** Legal or resource ownership relations. Never implied by stewardship. */
  legalOwnershipRelationRefs: string[];
  authority: HolonCoreAuthority;
  /** Relationship ids. References, never copied ownership. */
  relationshipRefs: string[];
  /** Evidence ids / paths. */
  provenanceRefs: string[];
  standing: EpistemicStanding;
  /**
   * PARENT Hub ancestry, when and only when a canonical source declares it.
   * Where no ancestry is recorded, the absence is `status-unknown`: not
   * observed is not the same as never existed. A root Hub carries
   * `never-existed` — evidenced, because HubCore declares no parent — and never
   * points at itself.
   */
  parentHubRef: Field<string>;
  /**
   * Hub membership/affiliation, which is NOT ancestry. A Hub's own id appears
   * here, never in `parentHubRef`.
   */
  hubAffiliationRef: Field<string>;
  /** Which canonical record this projection was derived from. */
  derivedFrom: string;
  label: typeof NOT_IMPLEMENTED_LABEL;
}

/** Per-identity validation row for the representative-identity test. */
export interface IdentityValidation {
  identityRef: string;
  name: string;
  canonicalIdentityOwner: string;
  isHub: boolean;
  boundaryStated: boolean;
  continuityPreserved: boolean;
  authorityUnchanged: boolean;
  relationshipsPreserved: boolean;
  provenancePreserved: boolean;
  productBoundaryPreserved: boolean;
  /** True when the projected boundary equals the canonical source boundary. */
  boundaryMatchesCanonical: boolean;
  /** True when no unobserved ancestry is reported as `never-existed`. */
  hubAncestryHonest: boolean;
  typedAbsences: string[];
  /** True when no field had to be invented to represent this identity. */
  fitsWithoutInventedFields: boolean;
  core: HolonCore;
}

export type CompatibilityCheckId =
  | "hubcore_behaviour_equivalent"
  | "non_hub_without_hub_ancestry"
  | "no_hub_capability_granted"
  | "relationships_by_reference"
  | "authority_envelope_unchanged"
  | "product_boundary_unchanged"
  | "truth_owner_unchanged"
  | "projection_remains_derived"
  | "source_not_mutated";

export interface CompatibilityCheck {
  id: CompatibilityCheckId;
  statement: string;
  passed: boolean;
  detail: string;
}

export interface RollbackExercise {
  method: string;
  validationMethod: string;
  beforeDigest: string;
  proposedDigest: string;
  restoredDigest: string;
  whatChanged: string[];
  whatDidNotChange: string[];
  toleratedDifferences: string[];
  outcome: "restored_equivalent" | "restored_with_differences" | "failed";
}

export type ResolutionOutcome =
  | "resolved_for_implementation_review"
  | "deferred"
  | "rejected_with_reason"
  | "unresolved";

export interface ResolutionReceipt {
  receiptId: string;
  claimId: "RC-HUB-001";
  predecessorEvidence: string[];
  governingEvidence: string[];
  proposedPrimitive: string;
  preservedHubSpecialisation: string;
  identitiesTested: IdentityValidation[];
  compatibility: CompatibilityCheck[];
  rollback: RollbackExercise;
  evidenceFor: string[];
  evidenceAgainst: string[];
  contradictionsRemaining: string[];
  typedAbsences: { kind: string; subject: string; note: string }[];
  steward: Field<string>;
  decisionActor: Field<string>;
  authorityBefore: string;
  authorityAfter: string;
  mustNotBeSupersededByChecks: { protection: string; upheld: boolean }[];
  implementationAuthority: "inspection_only";
  outcome: ResolutionOutcome;
  withheldReasons: string[];
  createdAt: string;
  label: typeof NOT_IMPLEMENTED_LABEL;
}

// ---------------------------------------------------------------------------
// Part Four-B — ratification. Append-only successor to the Four-A receipt.
//
// Nothing here is a new spine layer, registry, table or identity store. The
// appointment is an explicit USER-AUTHORED constitutional event; it is never
// inferred from folder layout, ownership metadata or architecture. Identity
// references point at records that already exist
// (src/modules/software/identity-ontology.ts); where none exists the name is
// preserved with a typed identity-reference absence.
// ---------------------------------------------------------------------------

/** Only two roles exist in this pass, and they are never collapsed. */
export type AppointmentRole = "continuing_steward" | "human_ratifying_decision_actor";

export interface ConstitutionalAppointment {
  role: AppointmentRole;
  /** The appointed party's name as written by the user. Never invented. */
  name: string;
  /** Canonical identity ref where one genuinely exists, else typed absence. */
  identityRef: Field<string>;
  /** Bounded to RC-HUB-001 constitutional ratification. Nothing wider. */
  scope: string;
  /** The highest authority this appointment can ever confer. */
  authorityCeiling: "inspection_only";
  provenance: string;
}

export interface ConstitutionalAppointmentEvent {
  eventId: string;
  claimId: "RC-HUB-001";
  /** Explicit user decision — the only thing that confers this authority. */
  source: string;
  at: string;
  appointments: ConstitutionalAppointment[];
  /** Parties explicitly excluded from decision authority. */
  nonDecisionActors: string[];
  authorityCeiling: "inspection_only";
  note: string;
}

/** Label used only when the successor receipt genuinely earns advancement. */
export const RATIFIED_LABEL =
  "RESOLVED FOR IMPLEMENTATION REVIEW — NOT IMPLEMENTED IN PRODUCTION" as const;

export interface SuccessorResolutionReceipt extends Omit<ResolutionReceipt, "label"> {
  /** The Four-A receipt this one succeeds. Never edits or replaces it. */
  predecessorReceiptId: string;
  predecessorOutcome: ResolutionOutcome;
  appointmentEventId: string;
  appointmentEvent: ConstitutionalAppointmentEvent;
  /** Chain: claim → contradiction → contract → Four-A → appointment → revalidation → outcome. */
  chain: string[];
  outcomeConditions: { condition: string; met: boolean }[];
  label: typeof RATIFIED_LABEL | typeof NOT_IMPLEMENTED_LABEL;
}

