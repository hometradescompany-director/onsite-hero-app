export const MYTHIC_HALLS_KIND = "AtlasMythicHallsProjection/v0" as const;

export type MythicHallsTransition =
  | "nomination_recorded"
  | "nomination_declined"
  | "admission_ratified"
  | "context_amended"
  | "honour_withdrawn"
  | "projection_superseded";

export type MythicHallsRefusalCode =
  | "missing_subject_identity"
  | "missing_source_event"
  | "missing_evidence"
  | "missing_decision"
  | "missing_steward"
  | "unresolved_contradiction"
  | "fabricated_presence"
  | "invented_speech"
  | "metaphysical_claim"
  | "automated_worth_ranking";

export interface MythicHallsCandidate {
  subjectIdentityRef: string;
  sourceEventRefs: readonly string[];
  evidenceRefs: readonly string[];
  decisionRef: string;
  stewardRef: string;
  unresolvedContradictionRefs?: readonly string[];
  representationClaims?: readonly (
    | "presence"
    | "invented_speech"
    | "afterlife_fact"
    | "supernatural_authority"
    | "automated_worth_ranking"
  )[];
}

export interface MythicHallsRefusal {
  code: MythicHallsRefusalCode;
  reason: string;
}

export interface MythicHallsEligibility {
  eligible: boolean;
  refusals: readonly MythicHallsRefusal[];
  satisfied: readonly string[];
}

export interface MythicHallsProjection {
  kind: typeof MYTHIC_HALLS_KIND;
  subjectIdentityRef: string;
  sourceEventRefs: readonly string[];
  evidenceRefs: readonly string[];
  decisionRef: string;
  stewardRef: string;
  standing: "governed_remembrance";
  metaphor: "elysium";
  authority: "projection_only";
}
