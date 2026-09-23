// Council/v0 -> Causality public-research commons.
//
// Pure projection only. Council remains advisory. This file grants no network
// capability and cannot publish anything.

import {
  buildCausalityContributionEnvelope,
  type CausalityContributionDraft,
  type CausalityContributionEnvelope,
} from "@/contracts/causality-contribution";
import type { CouncilSession } from "./types";
import { orderedTurns } from "./transcript";

export function buildCouncilCausalityContribution(input: {
  session: CouncilSession;
  contributionId: string;
  createdAt: string;
  draft: Omit<CausalityContributionDraft, "evidence"> & { evidence?: string };
}): CausalityContributionEnvelope {
  const spoken = orderedTurns(input.session).filter(
    (turn) => turn.role === "seat" && turn.outcome === "spoken",
  );
  const transcriptEvidence = spoken
    .map((turn) => {
      const receipts = turn.evidence.length ? ` [${turn.evidence.join("; ")}]` : "";
      return `${turn.seatId}: ${turn.text}${receipts}`;
    })
    .join("\n\n");

  return buildCausalityContributionEnvelope({
    contributionId: input.contributionId,
    createdAt: input.createdAt,
    origin: "atlas.council.v0",
    contributorName: "Atlas Council/v0",
    contributorAffiliation: "Endless Technologies / Atlas",
    sourceRefs: [
      `council-session:${input.session.id}`,
      ...spoken.map((turn) => `council-turn:${turn.id}`),
    ],
    draft: {
      ...input.draft,
      evidence: [input.draft.evidence, transcriptEvidence].filter(Boolean).join("\n\n"),
    },
  });
}
