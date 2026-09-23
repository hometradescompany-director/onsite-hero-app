// Steward Research ("Science") -> Causality public-research commons.
//
// Pure packet construction. Research claims remain claims; exporting one does
// not promote it, publish it, or alter its review standing.

import {
  buildCausalityContributionEnvelope,
  type CausalityContributionEnvelope,
  type CausalityEpistemicStatus,
} from "@/contracts/causality-contribution";
import type { ResearchClaim } from "./types";

function classToEpistemic(kind: ResearchClaim["epistemic_class"]): CausalityEpistemicStatus {
  switch (kind) {
    case "observed":
      return "OBSERVED";
    case "reported":
      return "USER-REPORTED";
    case "inferred":
      return "INFERRED";
    case "modelled":
    case "speculative":
      return "HYPOTHESIS";
  }
}

export function buildResearchCausalityContribution(input: {
  claim: ResearchClaim;
  contributionId: string;
  createdAt: string;
  title: string;
  addressesConcept: string;
  evidence?: string;
  alternativeExplanation?: string;
  falsification: string;
  scale?: string;
}): CausalityContributionEnvelope {
  const c = input.claim;
  const dimensions = Object.entries(c.dimensions)
    .map(([key, value]) => `${key}=${value}`)
    .join(", ");

  return buildCausalityContributionEnvelope({
    contributionId: input.contributionId,
    createdAt: input.createdAt,
    origin: "atlas.steward-research",
    contributorName: "Atlas Steward Research",
    contributorAffiliation: "Endless Technologies / Atlas",
    sourceRefs: [
      `research-mission:${c.mission_id}`,
      `research-claim:${c.id}@v${c.version}`,
    ],
    draft: {
      title: input.title,
      type: "EXPERIMENT",
      addressesConcept: input.addressesConcept,
      proposal: c.statement,
      scale: input.scale ?? "research",
      evidence: input.evidence ?? "",
      alternativeExplanation: input.alternativeExplanation ?? "",
      falsification: input.falsification,
      confidenceNote: [
        `Research confidence: ${c.confidence}`,
        dimensions ? `Dimensions: ${dimensions}` : "",
        c.superseded_by ? `Superseded by: ${c.superseded_by}` : "",
      ].filter(Boolean).join(". "),
      epistemicStatus: classToEpistemic(c.epistemic_class),
    },
  });
}
