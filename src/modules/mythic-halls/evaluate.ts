import {
  MYTHIC_HALLS_KIND,
  type MythicHallsCandidate,
  type MythicHallsEligibility,
  type MythicHallsProjection,
  type MythicHallsRefusal,
} from "./types";

function present(value: string): boolean {
  return value.trim().length > 0;
}

export function evaluateMythicHallsCandidate(
  candidate: MythicHallsCandidate,
): MythicHallsEligibility {
  const refusals: MythicHallsRefusal[] = [];
  const satisfied: string[] = [];

  const requireRef = (
    ok: boolean,
    code: MythicHallsRefusal["code"],
    reason: string,
    success: string,
  ) => {
    if (ok) satisfied.push(success);
    else refusals.push({ code, reason });
  };

  requireRef(
    present(candidate.subjectIdentityRef),
    "missing_subject_identity",
    "A Mythic Halls projection must reference an existing identity.",
    "subject_identity_referenced",
  );
  requireRef(
    candidate.sourceEventRefs.length > 0 &&
      candidate.sourceEventRefs.every(present),
    "missing_source_event",
    "At least one source event reference is required.",
    "source_events_referenced",
  );
  requireRef(
    candidate.evidenceRefs.length > 0 && candidate.evidenceRefs.every(present),
    "missing_evidence",
    "At least one source-near evidence reference is required.",
    "evidence_referenced",
  );
  requireRef(
    present(candidate.decisionRef),
    "missing_decision",
    "Admission requires an attributable decision record.",
    "decision_referenced",
  );
  requireRef(
    present(candidate.stewardRef),
    "missing_steward",
    "Admission requires an accountable steward.",
    "steward_referenced",
  );

  if ((candidate.unresolvedContradictionRefs ?? []).length > 0) {
    refusals.push({
      code: "unresolved_contradiction",
      reason:
        "Unresolved contradictions must be reviewed or explicitly carried by a later decision.",
    });
  } else {
    satisfied.push("no_unresolved_contradictions");
  }

  const claims = new Set(candidate.representationClaims ?? []);
  if (claims.has("presence")) {
    refusals.push({
      code: "fabricated_presence",
      reason: "Remembrance must not be represented as continuing presence.",
    });
  }
  if (claims.has("invented_speech")) {
    refusals.push({
      code: "invented_speech",
      reason: "Atlas must not invent speech, consent, memory, or endorsement.",
    });
  }
  if (
    claims.has("afterlife_fact") ||
    claims.has("supernatural_authority")
  ) {
    refusals.push({
      code: "metaphysical_claim",
      reason:
        "Mythic language may carry meaning but cannot be promoted to observed fact or authority.",
    });
  }
  if (claims.has("automated_worth_ranking")) {
    refusals.push({
      code: "automated_worth_ranking",
      reason: "Admission cannot be derived from an automated human-worth score.",
    });
  }

  if (claims.size === 0) satisfied.push("representation_boundary_preserved");

  return {
    eligible: refusals.length === 0,
    refusals,
    satisfied,
  };
}

export function projectMythicHallsAdmission(
  candidate: MythicHallsCandidate,
): MythicHallsProjection | null {
  const eligibility = evaluateMythicHallsCandidate(candidate);
  if (!eligibility.eligible) return null;

  return {
    kind: MYTHIC_HALLS_KIND,
    subjectIdentityRef: candidate.subjectIdentityRef,
    sourceEventRefs: [...candidate.sourceEventRefs],
    evidenceRefs: [...candidate.evidenceRefs],
    decisionRef: candidate.decisionRef,
    stewardRef: candidate.stewardRef,
    standing: "governed_remembrance",
    metaphor: "elysium",
    authority: "projection_only",
  };
}
