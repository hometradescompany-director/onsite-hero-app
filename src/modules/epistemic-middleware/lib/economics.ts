// Research economics — ideas are inexpensive to preserve, expensive to ratify.
// Most propositions should terminate at capture or a dormant registry entry.

import type { PropositionRecord, TriageAssessment } from "../types";
import { assessPipeline } from "./pipeline";

export function triageProposition(p: PropositionRecord): TriageAssessment {
  const a = assessPipeline(p);
  const observations = (p.supportingObservations ?? 0) + (p.contradictingObservations ?? 0);
  const tested = (p.predictionsSucceeded ?? 0) + (p.predictionsFailed ?? 0);

  if (a.mayEnterDoctrine) {
    return {
      id: p.id,
      disposition: "doctrine_review",
      preservationCost: "moderate",
      reviewAfterDays: 90,
      reason: "Pipeline complete and ratified. Eligible for doctrine review and continuous audit.",
    };
  }

  if (tested >= 1 && (p.falsifiers?.length ?? 0) >= 1) {
    return {
      id: p.id,
      disposition: "research_brief",
      preservationCost: "moderate",
      reviewAfterDays: 30,
      reason: "Predictively tested with a written falsifier. Worth a research brief, not doctrine.",
    };
  }

  if (observations >= 1) {
    return {
      id: p.id,
      disposition: "five_minute_pressure_test",
      preservationCost: "low",
      reviewAfterDays: 14,
      reason: "Observations exist but nothing has been tested. Spend five minutes, not a project.",
    };
  }

  if (p.claim.trim().length > 0 && p.completedStages.length <= 2) {
    return {
      id: p.id,
      disposition: "capture_only",
      preservationCost: "trivial",
      reviewAfterDays: 180,
      reason: "Interesting, unevidenced. Capture it cheaply and let reality accumulate the points.",
    };
  }

  return {
    id: p.id,
    disposition: "dormant_registry",
    preservationCost: "trivial",
    reviewAfterDays: 365,
    reason: "Preserved dormant. Nothing is discarded; nothing is promoted.",
  };
}
