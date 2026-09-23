import { describe, expect, it } from "vitest";
import {
  CAUSALITY_CONTRIBUTION_SCHEMA,
  CAUSALITY_PUBLIC_SURFACE,
  buildCausalityContributionEnvelope,
} from "../v1";
import { buildCouncilCausalityContribution } from "@/modules/council/causality-contribution";
import { createSession, appendTurn, seatTurn } from "@/modules/council/transcript";
import { resolveSeatStatus, getSeat } from "@/modules/council/seats";
import { buildDiamondCausalityContribution } from "@/modules/diamond/causality-contribution";
import type { DiamondFinding } from "@/modules/diamond/types";
import { buildResearchCausalityContribution } from "@/modules/steward-research/causality-contribution";
import type { ResearchClaim } from "@/modules/steward-research/types";
import { buildSoftwareCausalityContribution } from "@/modules/software/causality-contribution";
import { BUNDLES } from "@/modules/software/causality";

describe("Causality public commons contract", () => {
  it("is export-only and human-reviewed by construction", () => {
    const out = buildCausalityContributionEnvelope({
      contributionId: "c1",
      createdAt: "2026-09-18T00:00:00Z",
      origin: "test",
      contributorName: "test",
      contributorAffiliation: "test",
      draft: { title: "t", type: "OTHER", addressesConcept: "x", proposal: "y" },
    });
    expect(out.contract).toBe("ContributionAdapter/v1");
    expect(out.target).toBe(CAUSALITY_PUBLIC_SURFACE);
    expect(out.mode).toBe("export_only");
    expect(out.autoPublish).toBe(false);
    expect(out.humanReviewRequired).toBe(true);
    expect(out.packet.schemaVersion).toBe(CAUSALITY_CONTRIBUTION_SCHEMA);
  });

  it("projects a Council session without granting Council authority", () => {
    let session = createSession({
      id: "s1",
      topic: "Does explicit provenance improve diagnosis?",
      seatIds: ["gemini"],
      createdAt: "2026-09-18T00:00:00Z",
    });
    const seat = getSeat("gemini")!;
    const status = resolveSeatStatus(seat, Object.fromEntries(seat.requiredEnvNames.map((n) => [n, true])));
    session = appendTurn(session, seatTurn(session, {
      id: "t1",
      round: 1,
      seatId: "gemini",
      parentTurnId: null,
      at: "2026-09-18T00:01:00Z",
      status,
      text: "Test the claim against endpoint-only reconstruction.",
      outcome: "spoken",
      evidence: ["gateway test-model"],
    }));

    const out = buildCouncilCausalityContribution({
      session,
      contributionId: "council-1",
      createdAt: "2026-09-18T00:02:00Z",
      draft: {
        title: "Council research note",
        type: "COUNTEREXAMPLE",
        addressesConcept: session.topic,
        proposal: "Compare explicit-transition and endpoint-only reconstruction.",
      },
    });
    expect(out.autoPublish).toBe(false);
    expect(out.packet.provenance.origin).toBe("atlas.council.v0");
    expect(out.packet.evidence).toContain("gemini:");
  });

  it("projects Diamond findings without secret-bearing runtime authority", () => {
    const finding: DiamondFinding = {
      id: "f1",
      runId: "r1",
      targetId: "t1",
      probeId: "headers.hsts",
      standing: "observation",
      severity: "low",
      confidence: 0.5,
      title: "HSTS observation",
      observation: "Header was not observed.",
      remediation: "Set HSTS.",
      reproduction: null,
      retests: [],
    };
    const out = buildDiamondCausalityContribution({
      finding,
      contributionId: "diamond-1",
      createdAt: "2026-09-18T00:00:00Z",
    });
    expect(out.mode).toBe("export_only");
    expect(out.packet.epistemicStatus).toBe("OBSERVED");
    expect(out.packet.provenance.origin).toBe("atlas.diamond");
  });

  it("projects Steward Research claims as research, not promotion", () => {
    const claim: ResearchClaim = {
      id: "claim-1",
      mission_id: "mission-1",
      statement: "Explicit transition records may improve later reconstruction.",
      epistemic_class: "inferred",
      dimensions: { source_quality: 0.7, directness: 0.6 },
      confidence: 0.65,
      version: 1,
      superseded_by: null,
      created_at: "2026-09-18T00:00:00Z",
    };
    const out = buildResearchCausalityContribution({
      claim,
      contributionId: "research-1",
      createdAt: "2026-09-18T00:01:00Z",
      title: "Transition reconstruction hypothesis",
      addressesConcept: "provenance",
      falsification: "No measurable reconstruction advantage over endpoint-only records.",
    });
    expect(out.packet.epistemicStatus).toBe("INFERRED");
    expect(out.humanReviewRequired).toBe(true);
  });

  it("projects Software Hub evidence bundles with missing evidence preserved", () => {
    const out = buildSoftwareCausalityContribution({
      bundle: BUNDLES[0]!,
      contributionId: "software-1",
      createdAt: "2026-09-18T00:00:00Z",
    });
    expect(out.packet.evidence).toContain("Missing evidence:");
    expect(out.packet.confidenceNote).toContain("Temporal precedence");
    expect(out.autoPublish).toBe(false);
  });
});
