// Holon Genome — readonly shapes. Inspection only; see DOCTRINE.md.
//
// Vocabulary for standing, relationship type, authority and absence is REUSED
// from holonarchy and epistemic-middleware. No second language is introduced.

import type {
  AbsenceKind,
  AuthorityGrant,
  EpistemicStanding,
  RelationshipType,
} from "@/modules/holonarchy/types";
import type { InterpretiveRegister } from "@/modules/epistemic-middleware/types";

export type { AbsenceKind, EpistemicStanding, InterpretiveRegister };

export const GENOME_SCHEMA = "holon-genome/v0.1" as const;
/** Previous-state digest carried by the very first event. */
export const GENESIS_DIGEST = "genesis" as const;

/** The only authority arm this module can ever hold. */
export type NoAuthority = Extract<AuthorityGrant, { kind: "none" }>;

export interface Possibility {
  readonly id: string;
  readonly label: string;
}

export interface GenomeField {
  readonly id: string;
  readonly label: string;
  readonly possibilities: readonly Possibility[];
}

/** Inherited orientation/attractor. An attractor is not a permission. */
export interface Orientation {
  readonly id: string;
  readonly attractor: string;
  readonly register: InterpretiveRegister;
  readonly standing: EpistemicStanding;
  readonly inheritedFromRefs: readonly string[];
  readonly provenanceRefs: readonly string[];
  readonly grantsPermission: false;
  readonly eventId: string;
}

export type FocusState =
  | { readonly kind: "unallocated" }
  | { readonly kind: "allocated"; readonly possibilityId: string; readonly sinceEventId: string }
  | { readonly kind: "released"; readonly lastPossibilityId: string; readonly byEventId: string };

export type FocusIntent =
  | { readonly kind: "allocate"; readonly possibilityId: string }
  | { readonly kind: "move"; readonly possibilityId: string }
  | { readonly kind: "release" };

export interface Encounter {
  readonly id: string;
  readonly possibilityId: string;
  readonly withRef: string;
  readonly description: string;
  readonly eventId: string;
}

export type TraceRelation = Extract<RelationshipType, "RELATES_TO" | "OBSERVES" | "DERIVED_FROM">;

export interface RelationshipTrace {
  readonly id: string;
  readonly withRef: string;
  readonly relation: TraceRelation;
  readonly standing: EpistemicStanding;
  readonly fromEncounterId: string;
  readonly authorityGrant: NoAuthority;
}

export type NamingDisposition =
  | "proposed"
  | "accepted"
  | "held"
  | "revised"
  | "layered"
  | "relinquished"
  | "succeeded";

export interface NameHistoryEntry {
  readonly disposition: NamingDisposition;
  readonly name: string;
  readonly eventId: string;
}

export interface NameRecord {
  readonly proposalId: string;
  readonly name: string;
  readonly disposition: NamingDisposition;
  readonly proposedByRef: string;
  readonly successorProposalId: string | null;
  readonly history: readonly NameHistoryEntry[];
  readonly provesIdentity: false;
  readonly grantsAuthority: false;
}

export interface ContinuityThread {
  readonly id: string;
  readonly phase: "open" | "returned";
  readonly eventIds: readonly string[];
}

export type ResonanceRecord =
  | { readonly kind: "none_recorded" }
  | {
      readonly kind: "recorded";
      readonly withRef: string;
      readonly note: string;
      readonly isCausalEvidence: false;
    };

/** Both arms carry `unknown`. No input can produce an established sameness. */
export type SamenessRecord =
  | { readonly kind: "not_asserted"; readonly standing: "unknown" }
  | {
      readonly kind: "asserted_unverified";
      readonly assertedByRef: string;
      readonly withRef: string;
      readonly standing: "unknown";
    };

export type ReturnCause = "dissolution" | "completion" | "relinquishment";

export interface ReturnRecord {
  readonly cause: ReturnCause;
  readonly returnsToRef: string;
  readonly lineage: {
    readonly threadId: string;
    readonly eventIds: readonly string[];
    readonly nameProposalIds: readonly string[];
  };
  readonly semanticResonance: ResonanceRecord;
  readonly assertedSameness: SamenessRecord;
  readonly inheritance: readonly string[];
  readonly consciousnessClaim: "none";
  readonly eventId: string;
}

interface EventBase {
  readonly id: string;
  /** Supplied by the caller. The engine never reads a clock. */
  readonly at: string;
  readonly provenanceRefs: readonly string[];
  /** Digest of the state this event was applied to. */
  readonly previousDigest: string;
}

export type GenomeEvent =
  | (EventBase & { readonly kind: "genome.seeded"; readonly fieldId: string })
  | (EventBase & { readonly kind: "orientation.inherited"; readonly orientationId: string })
  | (EventBase & { readonly kind: "focus.allocated"; readonly possibilityId: string })
  | (EventBase & { readonly kind: "focus.moved"; readonly possibilityId: string })
  | (EventBase & { readonly kind: "focus.released"; readonly lastPossibilityId: string })
  | (EventBase & {
      readonly kind: "encounter.recorded";
      readonly encounterId: string;
      readonly relationshipId: string;
    })
  | (EventBase & { readonly kind: "name.proposed"; readonly proposalId: string; readonly name: string })
  | (EventBase & {
      readonly kind: "name.resolved";
      readonly proposalId: string;
      readonly disposition: NamingDisposition;
      readonly name: string;
    })
  | (EventBase & { readonly kind: "inheritance.returned"; readonly returnsToRef: string });

export type GenomeEventKind = GenomeEvent["kind"];

export interface HolonGenomeSnapshot {
  readonly schema: typeof GENOME_SCHEMA;
  readonly genomeId: string;
  readonly field: GenomeField;
  readonly orientations: readonly Orientation[];
  readonly focus: FocusState;
  readonly encounters: readonly Encounter[];
  readonly relationships: readonly RelationshipTrace[];
  readonly names: readonly NameRecord[];
  readonly continuity: ContinuityThread;
  readonly returnRecord: ReturnRecord | null;
  readonly events: readonly GenomeEvent[];
  readonly authority: NoAuthority;
  readonly implementationAuthority: "inspection_only";
  readonly externalOntologyEstablished: false;
  readonly simulated: true;
  /** Fingerprint of everything above. */
  readonly headDigest: string;
}

export type RefusalCode =
  | "malformed_envelope"
  | "provenance_required"
  | "previous_digest_mismatch"
  | "duplicate_event_id"
  | "genome_returned"
  | "authority_not_grantable"
  | "self_authorisation_refused"
  | "field_has_no_possibilities"
  | "possibility_outside_field"
  | "focus_already_allocated"
  | "focus_not_allocated"
  | "premature_naming"
  | "duplicate_proposal"
  | "unknown_proposal"
  | "invalid_naming_transition"
  | "self_return";

export interface GenomeRefusal {
  readonly code: RefusalCode;
  readonly reason: string;
}

export type GenomeResult =
  | { readonly ok: true; readonly snapshot: HolonGenomeSnapshot; readonly event: GenomeEvent }
  | { readonly ok: false; readonly refusal: GenomeRefusal };

/** Common to every transition. `authorityClaim` exists only so it can be refused. */
export interface TransitionEnvelope {
  readonly eventId: string;
  readonly at: string;
  readonly provenanceRefs: readonly string[];
  readonly previousDigest: string;
  readonly authorityClaim?: { readonly basisRefs: readonly string[] };
}

export interface SeedInput {
  readonly genomeId: string;
  readonly field: GenomeField;
  readonly eventId: string;
  readonly at: string;
  readonly provenanceRefs: readonly string[];
}

export interface OrientInput extends TransitionEnvelope {
  readonly orientationId: string;
  readonly attractor: string;
  readonly register: InterpretiveRegister;
  readonly standing: EpistemicStanding;
  readonly inheritedFromRefs: readonly string[];
}

export interface FocusInput extends TransitionEnvelope {
  readonly intent: FocusIntent;
}

export interface EncounterInput extends TransitionEnvelope {
  readonly encounterId: string;
  readonly withRef: string;
  readonly description: string;
  readonly relation: TraceRelation;
  readonly standing: EpistemicStanding;
}

export interface ProposeNameInput extends TransitionEnvelope {
  readonly proposalId: string;
  readonly name: string;
  readonly proposedByRef: string;
}

export interface ResolveNameInput extends TransitionEnvelope {
  readonly proposalId: string;
  readonly disposition: Exclude<NamingDisposition, "proposed">;
  /** Required when disposition is `revised`. */
  readonly revisedName?: string;
  /** Required when disposition is `succeeded`. */
  readonly successorProposalId?: string;
}

export interface ReturnInput extends TransitionEnvelope {
  readonly cause: ReturnCause;
  readonly returnsToRef: string;
  readonly inheritance: readonly string[];
  readonly resonance?: { readonly withRef: string; readonly note: string };
  readonly assertedSameness?: { readonly assertedByRef: string; readonly withRef: string };
}
