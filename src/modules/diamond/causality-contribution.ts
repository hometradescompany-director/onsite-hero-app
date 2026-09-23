// Diamond -> Causality public-research commons.
//
// Converts an existing Diamond finding into an export-only research packet.
// This does not run a probe, disclose secrets, or submit anything externally.

import {
  buildCausalityContributionEnvelope,
  type CausalityContributionEnvelope,
  type CausalityEpistemicStatus,
} from "@/contracts/causality-contribution";
import type { DiamondFinding } from "./types";

function standingToEpistemic(standing: DiamondFinding["standing"]): CausalityEpistemicStatus {
  switch (standing) {
    case "confirmed_vulnerability":
    case "verified_fixed":
      return "SUPPORTED";
    case "refuted":
      return "CONTRADICTED";
    case "observation":
      return "OBSERVED";
    default:
      return "OPEN";
  }
}

export function buildDiamondCausalityContribution(input: {
  finding: DiamondFinding;
  contributionId: string;
  createdAt: string;
  targetLabel?: string;
  alternativeExplanation?: string;
  falsification?: string;
}): CausalityContributionEnvelope {
  const f = input.finding;
  return buildCausalityContributionEnvelope({
    contributionId: input.contributionId,
    createdAt: input.createdAt,
    origin: "atlas.diamond",
    contributorName: "Diamond",
    contributorAffiliation: "Endless Technologies / Atlas",
    sourceRefs: [
      `diamond-finding:${f.id}`,
      `diamond-run:${f.runId}`,
      `diamond-target:${f.targetId}`,
      `diamond-probe:${f.probeId}`,
    ],
    draft: {
      title: f.title,
      type: "FAILURE CASE",
      addressesConcept: `Security control observed by ${f.probeId}`,
      proposal: f.observation,
      scale: "software / security",
      beforeState: f.standing,
      transition: "security observation -> finding -> review",
      afterState: f.retests?.at(-1)?.outcome ?? f.standing,
      evidence: [
        `Standing: ${f.standing}`,
        `Severity: ${f.severity}`,
        `Confidence: ${f.confidence}`,
        f.reproduction ? `Reproduction: ${f.reproduction}` : "",
        f.retests?.length ? `Retests: ${f.retests.map((r) => `${r.retestAt} ${r.outcome}: ${r.observation}`).join(" | ")}` : "",
      ].filter(Boolean).join("\n"),
      alternativeExplanation: input.alternativeExplanation ?? "",
      falsification: input.falsification ?? "A bounded retest or independent reproduction contradicts the observation.",
      confidenceNote: "Diamond confidence is bounded by finding standing and never represents certainty.",
      epistemicStatus: standingToEpistemic(f.standing),
    },
  });
}
