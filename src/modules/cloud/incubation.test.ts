import { describe, expect, it } from "vitest";

import {
  buildIncubationCampaign,
  canRequestExecution,
  daysUntil,
  makeResearchRunManifest,
} from "./incubation";

const NOW = new Date("2026-09-15T10:00:00Z");
const ENVELOPE = {
  availableCreditAud: 420,
  expiresAt: "2026-10-02T10:00:00Z",
  paymentFallbackVerified: true,
  cutoffVerified: true,
  serviceEligibilityVerified: true,
};

describe("promotional-credit incubation planning", () => {
  it("allocates the whole verified credit envelope without authorising execution", () => {
    const plan = buildIncubationCampaign(ENVELOPE, NOW);
    expect(plan.status).toBe("prepared_not_authorised");
    expect(plan.availableCreditAud).toBe(420);
    expect(plan.daysToExpiry).toBe(17);
    expect(plan.targetDailyBurnAud).toBeCloseTo(24.71, 2);
    expect(plan.stages.reduce((sum, stage) => sum + stage.allocationAud, 0)).toBeCloseTo(420, 2);
    expect(plan.requiredBeforeExecution).toContain("record explicit human authorisation for the cloud run");
  });

  it("keeps a deliberate export/shutdown reserve", () => {
    const plan = buildIncubationCampaign(ENVELOPE, NOW);
    const exportStage = plan.stages.find((stage) => stage.key === "export_shutdown")!;
    expect(exportStage.weight).toBe(0.10);
    expect(exportStage.allocationAud).toBe(42);
    expect(exportStage.durableOutput).toContain("shutdown receipt");
  });

  it("makes adversarial research the largest useful allocation", () => {
    const plan = buildIncubationCampaign(ENVELOPE, NOW);
    const adversarial = plan.stages.find((stage) => stage.key === "adversarial_research")!;
    expect(adversarial.allocationAud).toBe(126);
    expect(adversarial.weight).toBe(0.30);
  });

  it("refuses execution readiness until every retained gate and human authorisation are true", () => {
    expect(canRequestExecution(ENVELOPE, false, NOW)).toBe(false);
    expect(canRequestExecution({ ...ENVELOPE, cutoffVerified: false }, true, NOW)).toBe(false);
    expect(canRequestExecution({ ...ENVELOPE, availableCreditAud: 0 }, true, NOW)).toBe(false);
    expect(canRequestExecution(ENVELOPE, true, NOW)).toBe(true);
  });

  it("reports invalid or expired dates as zero days", () => {
    expect(daysUntil("not-a-date", NOW)).toBe(0);
    expect(daysUntil("2026-09-14T00:00:00Z", NOW)).toBe(0);
  });

  it("builds the five-artifact run manifest and never grants self-ratification", () => {
    const run = makeResearchRunManifest({
      id: "run.north-star.001",
      seedId: "seed.north-star",
      question: "Can the native definition be recovered from primary evidence?",
      method: "bounded recovery + counterevidence search",
      sources: ["repository", "primary conversation evidence"],
      provider: "google_cloud",
      modelOrTool: "vertex/gemini",
      maximumCostAud: 12,
      stopConditions: ["budget ceiling reached", "source corpus exhausted"],
    });

    expect(run.expectedArtifacts).toEqual([
      "seed_record",
      "run_manifest",
      "evidence_ledger",
      "challenge_report",
      "promotion_packet",
    ]);
    expect(run.promotionAuthority).toBe("human_review_only");
  });

  it("rejects an unbounded research run", () => {
    expect(() =>
      makeResearchRunManifest({
        id: "run.bad",
        seedId: "seed.north-star",
        question: "research",
        method: "unbounded",
        sources: [],
        provider: "google_cloud",
        modelOrTool: "vertex/gemini",
        maximumCostAud: 0,
        stopConditions: [],
      }),
    ).toThrow();
  });
});
