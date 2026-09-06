// Migration rehearsal — declarative types.
//
// Part Three of the reconciliation artefact. Inspection only. A rehearsal is a
// derived reading of the existing snapshot; it owns no storage, emits no
// production event, and cannot authorise execution.
//
// "accepted" is deliberately NOT an allowed outcome: this pass cannot
// authorise a production migration, so it may not use the word that would.

import type { EvidenceRef, Field, MigrationClassification, MigrationItem } from "../types";

export const REHEARSAL_NAME = "MigrationRehearsal" as const;
export const REHEARSAL_VERSION = "v0.1" as const;

/**
 * What this run actually is. No hypothetical post-migration graph is simulated:
 * the pass evaluates each proposed item against the CURRENT snapshot and states
 * what would block it. Calling that a full post-migration rehearsal would
 * overclaim, so the run is labelled a preflight.
 */
export const REHEARSAL_MODE = "rehearsal_preflight" as const;

/** Full hypothetical graph simulation remains deferred, and is typed as such. */
export const POST_STATE_SIMULATION_STATUS = {
  status: "deferred" as const,
  statement:
    "Full hypothetical post-migration graph simulation is not implemented. After-state projections are per-item readings of the current snapshot, labelled PROPOSED, and are not a simulated graph.",
};

/** Label every hypothetical after-state carries. Never remove it. */
export const PROPOSED_LABEL = "PROPOSED REHEARSAL PROJECTION — NOT IMPLEMENTED" as const;

export type RehearsalOutcome =
  | "safe_for_later_review"
  | "deferred"
  | "rejected_with_reason"
  | "unresolved";

/** The fifteen hard-stop conditions. Each fails closed with an exact reason. */
export const HARD_STOP_CODES = [
  "TRUTH_OWNERSHIP_DUPLICATED",
  "CANONICAL_OWNERSHIP_UNESTABLISHED",
  "PROVENANCE_MISSING_OR_LOST",
  "PROVENANCE_CONTRADICTORY",
  "MUST_NOT_BE_SUPERSEDED_VIOLATED",
  "A1A1_WOULD_BE_LOST",
  "CALIBRATION_IDENTITY_WOULD_GAIN_AUTHORITY",
  "PRODUCT_BOUNDARY_WOULD_COLLAPSE",
  "PROJECTION_WOULD_BECOME_TRUTH_OWNER",
  "RELATIONSHIP_INTERPRETED_AS_PERMISSION",
  "DEFERRED_SEED_WOULD_ACTIVATE",
  "ROLLBACK_ABSENT_OR_UNTESTABLE",
  "VALIDATION_CANNOT_OBSERVE_BENEFIT",
  "PII_WOULD_CROSS_BOUNDARY",
  "WOULD_ORPHAN_AN_ARTEFACT",
  "UNAPPROVED_SCHEMA_CHANGE_REQUIRED",
] as const;

export type HardStopCode = (typeof HARD_STOP_CODES)[number];

/** What a hard stop does to the outcome. Never "allow". */
export type HardStopDisposition = "reject" | "defer" | "unresolved";

export interface HardStopFinding {
  code: HardStopCode;
  disposition: HardStopDisposition;
  reason: string;
  evidence: string[];
}

/** A single side of a before/after ownership projection. */
export interface OwnershipProjection {
  /** Present only on the after-state. */
  label?: typeof PROPOSED_LABEL;
  truthOwner: Field<string>;
  identityContinuity: string[];
  capabilityOwnership: { capabilityId: string; owner: Field<string> }[];
  serviceEmbodiments: { serviceId: string; capabilityRef: string; truthOwner: string }[];
  relationshipEdges: string[];
  permissionEnvelopes: string[];
  contradictionCount: number;
  unresolvedEvidence: string[];
  orphanCount: number;
  affectedProductBoundaries: string[];
}

export interface RehearsalProjectionPair {
  before: OwnershipProjection;
  after: OwnershipProjection;
  /** Stated deltas, none of which have been applied. */
  expectedTransformations: string[];
}

export interface RehearsalReceipt {
  receiptId: string;
  migrationItemId: string;
  rehearsalRunId: string;
  classification: MigrationClassification;
  currentTruthOwner: Field<string>;
  proposedTruthOwner: Field<string>;
  affectedIdentities: string[];
  affectedCapabilities: string[];
  affectedRelationships: string[];
  evidenceFor: EvidenceRef[];
  evidenceAgainst: EvidenceRef[];
  provenanceRefs: string[];
  contradictionsEncountered: string[];
  typedAbsences: TypedAbsenceNote[];
  mustNotBeSupersededByChecks: SupersessionCheck[];
  authorityBefore: string;
  authorityAfter: string;
  expectedTransformations: string[];
  validationMethod: string;
  rollbackMethod: string;
  observableBenefit: string;
  runtimeRisk: MigrationItem["runtimeRisk"];
  outcome: RehearsalOutcome;
  withheldReasons: HardStopFinding[];
  projections: RehearsalProjectionPair;
  createdAt: string;
}

export interface SupersessionCheck {
  claimId: string;
  protectedAgainst: string;
  held: boolean;
  note: string;
}

/** Reuses the Software Hub absence vocabulary. No third absence language. */
export interface TypedAbsenceNote {
  subject: string;
  absence: import("../types").AbsenceKind;
  statement: string;
}

export type OrphanKind =
  | "CAPABILITY_WITHOUT_OWNER"
  | "SERVICE_WITHOUT_CAPABILITY"
  | "RELATIONSHIP_MISSING_ENDPOINT"
  | "EVENT_WITHOUT_REGISTRY_OR_CONSUMER"
  | "CONTRACT_WITHOUT_CALLER"
  | "MODULE_OUTSIDE_SPINE"
  | "COMPETING_TRUTH_OWNERS"
  | "DUPLICATED_RESPONSIBILITY"
  | "PROJECTION_ACTING_AS_CANONICAL_STATE"
  | "MIGRATION_DEPENDENCY_CYCLE"
  | "MIGRATION_ORDERED_BEFORE_PREREQUISITE"
  | "IDENTITY_CONTINUITY_WOULD_BREAK"
  | "ACCEPTED_PACKAGE_WITH_INADEQUATE_PROVENANCE";

export interface OrphanFinding {
  kind: OrphanKind;
  subject: string;
  statement: string;
  evidence: string[];
  /** Part Three reports; it never repairs. */
  repaired: false;
}

export interface OrderingEntry {
  migrationItemId: string;
  position: number | null;
  prerequisites: string[];
  dependants: string[];
  blockingContradictions: string[];
  blockingTypedAbsences: string[];
  earliestSafeReviewPosition: number | null;
  independentlyReversible: boolean;
  note: string;
}

export interface MigrationOrdering {
  ordered: OrderingEntry[];
  /** Items excluded because a prerequisite is invalid or cyclic. */
  unordered: OrderingEntry[];
  cycles: string[][];
  refusedToOrder: boolean;
}

export interface FixtureExpectation {
  /** Opaque reference. Never a real person or business record. */
  fixtureRef: string;
  expectedIdentity: string;
  shape: string;
}

export interface FixtureCoverageEntry extends FixtureExpectation {
  located: boolean;
  payloadMounted: boolean;
  registrationState: string;
  searchedLocations: string[];
  typedAbsence: TypedAbsenceNote | null;
  /** What the rehearsal can still conclude without the payload. */
  validWithoutPayload: string[];
  discrepancies: string[];
}

export interface FixtureCoverage {
  entries: FixtureCoverageEntry[];
  mountedCount: number;
  locatedCount: number;
  expectedCount: number;
  statement: string;
}

export interface RehearsalRun {
  name: typeof REHEARSAL_NAME;
  version: typeof REHEARSAL_VERSION;
  /** `rehearsal_preflight` — not a full post-migration rehearsal. */
  mode: typeof REHEARSAL_MODE;
  postStateSimulation: typeof POST_STATE_SIMULATION_STATUS;
  rehearsalRunId: string;
  rehearsedAt: string;
  /** Everything the rehearsal read. It reads no database. */
  inputs: string[];
  receipts: RehearsalReceipt[];
  outcomeCounts: Record<RehearsalOutcome, number>;
  fixtureCoverage: FixtureCoverage;
  ordering: MigrationOrdering;
  orphans: OrphanFinding[];
  typedAbsences: TypedAbsenceNote[];
  rollbackReadiness: { migrationItemId: string; reversible: boolean; method: string }[];
  /** Constant. This pass never rises above inspection. */
  implementationAuthority: "inspection_only";
  emits: never[];
}
