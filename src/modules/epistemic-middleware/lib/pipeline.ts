// Epistemic Stewardship Pipeline — pure evaluation.
//
// The single invariant: no stage may be skipped, and no claimed stage counts
// unless the record carries the evidence that stage is supposed to produce.
// Curiosity is unrestricted; promotion is constrained.

import type {
  NonEvidentialAppeal,
  PipelineAssessment,
  PipelineStage,
  PropositionRecord,
  StageGate,
} from "../types";

const clamp01 = (n: number) => (Number.isNaN(n) ? 0 : Math.max(0, Math.min(1, n)));

/** Canonical order. Index position is the ladder. */
export const PIPELINE_STAGES: readonly PipelineStage[] = [
  "observation",
  "capture",
  "evidence_collection",
  "cross_domain_comparison",
  "contradiction_search",
  "alternative_explanations",
  "predictive_testing",
  "confidence_estimation",
  "research_registry",
  "doctrine_review",
  "implementation",
  "continuous_audit",
] as const;

/** Origin appeals that are never evidence, whatever the source. */
export const NON_EVIDENTIAL_APPEALS: ReadonlySet<NonEvidentialAppeal> = new Set([
  "age",
  "novelty",
  "popularity",
  "ridicule",
  "authority",
]);

/** The eight questions asked of every proposition, regardless of origin. */
export const RESEARCH_POSTURE_QUESTIONS: readonly string[] = [
  "What is being claimed?",
  "What observations support it?",
  "What observations contradict it?",
  "What assumptions are hidden?",
  "What independent traditions observed something similar?",
  "What modern evidence exists?",
  "What remains unknown?",
  "How could this be falsified?",
] as const;

function evidenceFor(stage: PipelineStage, p: PropositionRecord): StageGate {
  const claimed = p.completedStages.includes(stage);
  const gate = (satisfied: boolean, reason: string): StageGate => ({
    stage,
    satisfied: satisfied && claimed,
    reason: !claimed
      ? "Not yet claimed by a steward."
      : satisfied
        ? reason
        : reason,
  });

  switch (stage) {
    case "observation":
      return gate(p.claim.trim().length > 0, "A claim is stated in one sentence.");
    case "capture":
      return gate(p.id.trim().length > 0, "The proposition is recorded under a stable key.");
    case "evidence_collection":
      return gate(
        (p.supportingObservations ?? 0) + (p.contradictingObservations ?? 0) > 0,
        "At least one observation has been collected for or against.",
      );
    case "cross_domain_comparison":
      return gate(
        (p.independentDomains?.length ?? 0) >= 2,
        "Two or more independent domains have been compared.",
      );
    case "contradiction_search":
      return gate(
        p.contradictingObservations !== undefined,
        "Contradicting observations were actively searched for and counted (zero is a valid count).",
      );
    case "alternative_explanations":
      return gate(
        (p.alternativeExplanations ?? 0) >= 1,
        "At least one alternative explanation is recorded rather than dismissed.",
      );
    case "predictive_testing":
      return gate(
        (p.predictionsMade ?? 0) >= 1 &&
          (p.predictionsSucceeded ?? 0) + (p.predictionsFailed ?? 0) >= 1,
        "A prediction was made ahead of the observation that tested it.",
      );
    case "confidence_estimation":
      return gate(
        (p.falsifiers?.length ?? 0) >= 1,
        "At least one falsifier is written down; confidence without a falsifier is belief.",
      );
    case "research_registry":
      return gate(
        p.assumptionsSurfaced !== undefined && p.openUnknowns !== undefined,
        "Assumptions and open unknowns are registered rather than closed.",
      );
    case "doctrine_review":
      return gate(
        p.humanRatified === true,
        "Doctrine promotion requires explicit recorded human ratification.",
      );
    case "implementation":
      return gate(p.humanRatified === true, "Implementation follows ratified doctrine only.");
    case "continuous_audit":
      return gate(
        typeof p.lastReviewedAt === "string" && p.lastReviewedAt.length > 0,
        "The record carries a most-recent review timestamp.",
      );
    default:
      return gate(false, "Unknown stage. Fails closed.");
  }
}

export function assessPipeline(p: PropositionRecord): PipelineAssessment {
  const gates = PIPELINE_STAGES.map((stage) => evidenceFor(stage, p));

  // Reached stage = furthest contiguous satisfied prefix. Skipping is impossible.
  let reachedIndex = -1;
  for (let i = 0; i < gates.length; i += 1) {
    if (!gates[i].satisfied) break;
    reachedIndex = i;
  }
  const reachedStage = reachedIndex < 0 ? "observation" : PIPELINE_STAGES[reachedIndex];
  const nextStage =
    reachedIndex + 1 < PIPELINE_STAGES.length ? PIPELINE_STAGES[reachedIndex + 1] : null;

  // Claimed but unsupported, or supported but out of order.
  const unearnedClaims = PIPELINE_STAGES.filter(
    (stage, i) => p.completedStages.includes(stage) && (!gates[i].satisfied || i > reachedIndex),
  );

  const discountedAppeals = Array.from(new Set(p.appealsOffered ?? [])).filter((a) =>
    NON_EVIDENTIAL_APPEALS.has(a),
  );

  const doctrineIndex = PIPELINE_STAGES.indexOf("doctrine_review");
  const mayEnterDoctrine = reachedIndex >= doctrineIndex && p.humanRatified === true;

  const support = p.supportingObservations ?? 0;
  const against = p.contradictingObservations ?? 0;
  const succeeded = p.predictionsSucceeded ?? 0;
  const failed = p.predictionsFailed ?? 0;
  const unknowns = p.openUnknowns ?? 0;

  // Saturating and never certain. Contradictions, failed predictions and open
  // unknowns all pull confidence down; appeals contribute nothing at all.
  const evidenceMass = support + succeeded * 2;
  const counterMass = against + failed * 2;
  let confidence = evidenceMass === 0 && counterMass === 0
    ? 0.1
    : clamp01(
        (1 - Math.pow(0.8, evidenceMass)) * (1 - Math.min(0.9, counterMass * 0.15)),
      );
  confidence = clamp01(confidence - Math.min(0.3, unknowns * 0.05));
  confidence = Math.min(confidence, 0.95); // uncertainty is preserved, always

  const reason = mayEnterDoctrine
    ? "Every prior stage is evidenced and ratification is recorded. Doctrine is earned."
    : `Held at "${reachedStage}". Next required stage: ${nextStage ?? "none"}.` +
      (unearnedClaims.length
        ? ` Unearned claims discounted: ${unearnedClaims.join(", ")}.`
        : "") +
      (discountedAppeals.length
        ? ` Non-evidential appeals discounted: ${discountedAppeals.join(", ")}.`
        : "");

  return {
    id: p.id,
    claim: p.claim,
    reachedStage,
    nextStage,
    gates,
    unearnedClaims,
    mayEnterDoctrine,
    discountedAppeals,
    confidence: Number(confidence.toFixed(3)),
    reason,
  };
}
