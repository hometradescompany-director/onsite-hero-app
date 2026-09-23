// Software Hub -> Causality public-research commons.
//
// Projects an existing evidence bundle into the public research packet shape.
// No network call, publication, repository mutation, or authority grant occurs.

import {
  buildCausalityContributionEnvelope,
  type CausalityContributionEnvelope,
} from "@/contracts/causality-contribution";
import type { EvidenceBundle } from "./causality";

export function buildSoftwareCausalityContribution(input: {
  bundle: EvidenceBundle;
  contributionId: string;
  createdAt: string;
  title?: string;
  evidenceDetail?: string;
}): CausalityContributionEnvelope {
  const b = input.bundle;
  return buildCausalityContributionEnvelope({
    contributionId: input.contributionId,
    createdAt: input.createdAt,
    origin: "atlas.software-hub",
    contributorName: "Atlas Software Hub",
    contributorAffiliation: "Endless Technologies / Atlas",
    sourceRefs: [
      `software-evidence-bundle:${b.id}`,
      ...b.evidenceIds.map((id) => `software-evidence:${id}`),
    ],
    draft: {
      title: input.title ?? b.claim,
      type: "FAILURE CASE",
      addressesConcept: b.claim,
      proposal: `Current causal standing: ${b.currentConfidence}. Next verification step: ${b.nextVerificationStep}`,
      scale: "software / systems engineering",
      evidence: [
        input.evidenceDetail ?? "",
        `Evidence IDs: ${b.evidenceIds.join(", ") || "none"}`,
        `Missing evidence: ${b.missingEvidence.join(" | ") || "none recorded"}`,
      ].filter(Boolean).join("\n"),
      alternativeExplanation: b.strongestAlternativeHypothesisId.kind === "known"
        ? `Alternative hypothesis: ${b.strongestAlternativeHypothesisId.value}`
        : `Alternative hypothesis unresolved: ${b.strongestAlternativeHypothesisId.absence}`,
      falsification: b.nextVerificationStep,
      confidenceNote: "Causal strength is qualitative. Temporal precedence and resemblance are not attribution.",
      epistemicStatus: b.currentConfidence === "causally-demonstrated" ? "SUPPORTED" : "OPEN",
    },
  });
}
