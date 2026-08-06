import { describe, expect, it } from "vitest";
import {
  ATLAS_SELF_ENTRY_FRAMEWORK,
  assessArtifactStewardship,
  assessPipeline,
  buildScoreboard,
  PIPELINE_STAGES,
  triageProposition,
  type PropositionRecord,
} from "..";

const base: PropositionRecord = { id: "p1", claim: "A claim under test.", completedStages: [] };

const full = (over: Partial<PropositionRecord> = {}): PropositionRecord => ({
  ...base,
  completedStages: [...PIPELINE_STAGES],
  supportingObservations: 6,
  contradictingObservations: 0,
  assumptionsSurfaced: 2,
  independentDomains: ["engineering", "ecology"],
  alternativeExplanations: 2,
  predictionsMade: 3,
  predictionsSucceeded: 3,
  predictionsFailed: 0,
  falsifiers: ["Observe X absent under Y."],
  openUnknowns: 1,
  humanRatified: true,
  lastReviewedAt: new Date().toISOString(),
  ...over,
});

describe("pipeline", () => {
  it("has twelve ordered stages ending in continuous audit", () => {
    expect(PIPELINE_STAGES).toHaveLength(12);
    expect(PIPELINE_STAGES[0]).toBe("observation");
    expect(PIPELINE_STAGES.at(-1)).toBe("continuous_audit");
  });

  it("refuses to skip stages even when every stage is claimed", () => {
    const a = assessPipeline({ ...base, completedStages: [...PIPELINE_STAGES] });
    expect(a.reachedStage).toBe("capture");
    expect(a.mayEnterDoctrine).toBe(false);
    expect(a.unearnedClaims).toContain("evidence_collection");
  });

  it("never lets doctrine be entered without recorded human ratification", () => {
    const a = assessPipeline(full({ humanRatified: false }));
    expect(a.mayEnterDoctrine).toBe(false);
  });

  it("permits doctrine only when every prior stage is evidenced", () => {
    const a = assessPipeline(full());
    expect(a.reachedStage).toBe("continuous_audit");
    expect(a.nextStage).toBeNull();
    expect(a.mayEnterDoctrine).toBe(true);
  });

  it("discounts origin appeals and never raises confidence with them", () => {
    const plain = assessPipeline(full());
    const appealed = assessPipeline(
      full({ appealsOffered: ["age", "novelty", "popularity", "ridicule", "authority"] }),
    );
    expect(appealed.discountedAppeals).toHaveLength(5);
    expect(appealed.confidence).toBe(plain.confidence);
  });

  it("preserves uncertainty — confidence never reaches certainty", () => {
    const a = assessPipeline(full({ supportingObservations: 10_000, openUnknowns: 0 }));
    expect(a.confidence).toBeLessThanOrEqual(0.95);
  });

  it("lowers confidence when contradictions and failed predictions stand", () => {
    const clean = assessPipeline(full());
    const messy = assessPipeline(full({ contradictingObservations: 4, predictionsFailed: 2 }));
    expect(messy.confidence).toBeLessThan(clean.confidence);
  });
});

describe("research economics", () => {
  it("defaults an unevidenced idea to cheap capture", () => {
    expect(triageProposition(base).disposition).toBe("capture_only");
    expect(triageProposition(base).preservationCost).toBe("trivial");
  });

  it("pressure-tests observations before briefing them", () => {
    expect(
      triageProposition({ ...base, supportingObservations: 2 }).disposition,
    ).toBe("five_minute_pressure_test");
  });

  it("only reaches doctrine review when the pipeline is complete", () => {
    expect(triageProposition(full()).disposition).toBe("doctrine_review");
  });
});

describe("scoreboard", () => {
  it("always includes Atlas on its own board", () => {
    const rows = buildScoreboard([
      {
        framework: "some_model",
        supportingObservations: 5,
        successfulPredictions: 1,
        failedPredictions: 0,
        contradictions: 0,
        unknowns: 0,
        lastReviewedAt: new Date().toISOString(),
      },
    ]);
    expect(rows.map((r) => r.framework)).toContain(ATLAS_SELF_ENTRY_FRAMEWORK);
  });

  it("eliminates nothing and flags unreviewed frameworks", () => {
    const rows = buildScoreboard([]);
    expect(rows.every((r) => r.eliminated === false)).toBe(true);
    expect(rows[0].auditOverdue).toBe(true);
  });
});

describe("museum principle", () => {
  it("blocks every action question until continuity is answered", () => {
    const a = assessArtifactStewardship({ artifact: "laptop", proposedAction: "use" });
    expect(a.permitted).toBe(false);
    expect(a.recommendedAction).toBe("investigate");
  });

  it("prefers preservation over consumptive use of scarce continuity", () => {
    const a = assessArtifactStewardship({
      artifact: "prototype unit",
      existingRole: "first production run survivor",
      remainingExamples: 2,
      proposedAction: "use",
    });
    expect(a.permitted).toBe(false);
    expect(a.recommendedAction).toBe("preserve");
    expect(a.useIsNotStewardship).toBe(true);
  });

  it("permits action once continuity is recorded and not foreclosed", () => {
    const a = assessArtifactStewardship({
      artifact: "workshop drill",
      existingRole: "daily tool, many examples",
      remainingExamples: 4000,
      proposedAction: "use",
    });
    expect(a.permitted).toBe(true);
  });
});
