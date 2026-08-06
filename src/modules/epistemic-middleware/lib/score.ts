// Scoring API — one entry point that runs the whole middleware over a single
// proposition and returns a scored doctrine candidate.
//
// The Fruit Maturity Principle has teeth here: a proposition may pass every
// gate and still be refused eligibility because no season has passed.

import type { DoctrineCandidateScore, PropositionRecord } from "../types";
import { assessMaturity } from "./maturity";
import { triageProposition } from "./economics";
import { assessPipeline } from "./pipeline";

export function scoreDoctrineCandidate(p: PropositionRecord): DoctrineCandidateScore {
  const pipeline = assessPipeline(p);
  const triage = triageProposition(p);
  const maturity = assessMaturity(p);

  const structurallyEligible = pipeline.mayEnterDoctrine;
  const experientiallyMature = maturity.band !== "green";

  const verdict: DoctrineCandidateScore["verdict"] =
    structurallyEligible && experientiallyMature
      ? "eligible_for_review"
      : triage.disposition === "research_brief" || triage.disposition === "doctrine_review"
        ? "research"
        : "held";

  const reason =
    verdict === "eligible_for_review"
      ? `Every stage is evidenced, ratification is recorded, and maturity is "${maturity.band}". Eligible for doctrine review — eligibility is not truth.`
      : structurallyEligible && !experientiallyMature
        ? "Structurally complete and ratified, but green: the fruit looks formed and the juice has not developed. Held until reality accumulates."
        : pipeline.reason;

  return {
    id: p.id,
    claim: p.claim,
    verdict,
    pipeline,
    triage,
    maturity,
    confidence: pipeline.confidence,
    discountedAppeals: pipeline.discountedAppeals,
    reason,
  };
}
