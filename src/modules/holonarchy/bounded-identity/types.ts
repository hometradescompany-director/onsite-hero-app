// Part Four-A — the neutral bounded-identity primitive.
//
// HolonCore states what a bounded identity requires WITHOUT reference to Hub.
// It is a constitutional contract, not storage: nothing here creates a table,
// a registry, an event, a permission or a production record. Every instance is
// DERIVED at call time from already-canonical sources (HubCore, HolonRecord,
// ArchitectureSubject) and is discarded when the caller stops holding it.
//
// `HolonCore` is a new name in this repository: no prior symbol, type, route,
// table or test uses it (verified by search before authoring).

import type { AuthorityClass, EpistemicStanding, Field } from "../types";

export const HOLON_CORE_NAME = "HolonCore" as const;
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
export interface HolonCoreAuthority {
  authorityClass: AuthorityClass;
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
  authority: HolonCoreAuthority;
  /** Relationship ids. References, never copied ownership. */
  relationshipRefs: string[];
  /** Evidence ids / paths. */
  provenanceRefs: string[];
  standing: EpistemicStanding;
  /**
   * Hub ancestry, when and only when it genuinely exists. For every non-Hub
   * identity this is a typed absence of kind `never-existed` — the whole point
   * of RC-HUB-001. It is NEVER required, and never invented.
   */
  parentHubRef: Field<string>;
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
