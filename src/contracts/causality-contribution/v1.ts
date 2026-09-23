// Causality public-research contribution contract.
//
// This is a transport-neutral mirror of the public Causality Contribution Lab
// packet shape. It deliberately does not submit, publish, mutate, or grant
// authority. Atlas modules may only construct exportable packets through this
// seam until an explicit ContributionAdapter/v1 transport is separately
// authorised.
//
// Public surface: https://causal-trajectory.lovable.app

export const CAUSALITY_CONTRIBUTION_SCHEMA = "causality.research.v1" as const;
export const CAUSALITY_PUBLIC_SURFACE = "https://causal-trajectory.lovable.app" as const;

export type CausalityEpistemicStatus =
  | "OBSERVED"
  | "USER-REPORTED"
  | "INFERRED"
  | "HYPOTHESIS"
  | "SUPPORTED"
  | "CONTRADICTED"
  | "UNKNOWN"
  | "OPEN";

export interface CausalityContributionPacket {
  schemaVersion: typeof CAUSALITY_CONTRIBUTION_SCHEMA;
  packetKind: "contribution";
  contributionId: string;
  createdAt: string;
  title: string;
  type: string;
  addressesConcept: string;
  proposal: string;
  scale: string;
  beforeState: string;
  transition: string;
  afterState: string;
  evidence: string;
  alternativeExplanation: string;
  falsification: string;
  confidenceNote: string;
  epistemicStatus: CausalityEpistemicStatus;
  contributor: {
    name: string;
    affiliation: string;
    contact: string;
  };
  provenance: {
    origin: string;
    surface: string;
    userAgentFamily: string;
    digestAlgorithm: "SHA-256" | "unavailable";
    digest: string | null;
  };
}

export interface CausalityContributionDraft {
  title: string;
  type: string;
  addressesConcept: string;
  proposal: string;
  scale?: string;
  beforeState?: string;
  transition?: string;
  afterState?: string;
  evidence?: string;
  alternativeExplanation?: string;
  falsification?: string;
  confidenceNote?: string;
  epistemicStatus?: CausalityEpistemicStatus;
}

export interface CausalityContributionEnvelope {
  contract: "ContributionAdapter/v1";
  target: typeof CAUSALITY_PUBLIC_SURFACE;
  mode: "export_only";
  autoPublish: false;
  humanReviewRequired: true;
  sourceRefs: readonly string[];
  packet: CausalityContributionPacket;
}

export function buildCausalityContributionEnvelope(input: {
  contributionId: string;
  createdAt: string;
  origin: string;
  contributorName: string;
  contributorAffiliation: string;
  draft: CausalityContributionDraft;
  sourceRefs?: readonly string[];
}): CausalityContributionEnvelope {
  const packet: CausalityContributionPacket = {
    schemaVersion: CAUSALITY_CONTRIBUTION_SCHEMA,
    packetKind: "contribution",
    contributionId: input.contributionId,
    createdAt: input.createdAt,
    title: input.draft.title,
    type: input.draft.type,
    addressesConcept: input.draft.addressesConcept,
    proposal: input.draft.proposal,
    scale: input.draft.scale ?? "",
    beforeState: input.draft.beforeState ?? "",
    transition: input.draft.transition ?? "",
    afterState: input.draft.afterState ?? "",
    evidence: input.draft.evidence ?? "",
    alternativeExplanation: input.draft.alternativeExplanation ?? "",
    falsification: input.draft.falsification ?? "",
    confidenceNote: input.draft.confidenceNote ?? "",
    epistemicStatus: input.draft.epistemicStatus ?? "OPEN",
    contributor: {
      name: input.contributorName,
      affiliation: input.contributorAffiliation,
      contact: "",
    },
    provenance: {
      origin: input.origin,
      surface: "atlas",
      userAgentFamily: "atlas-module",
      digestAlgorithm: "unavailable",
      digest: null,
    },
  };

  return {
    contract: "ContributionAdapter/v1",
    target: CAUSALITY_PUBLIC_SURFACE,
    mode: "export_only",
    autoPublish: false,
    humanReviewRequired: true,
    sourceRefs: [...(input.sourceRefs ?? [])],
    packet,
  };
}
