import { describe, expect, it } from "vitest";
import {
  ATLAS_SELF_ENTRY_FRAMEWORK,
  assessArtifactStewardship,
  assessPipeline,
  buildScoreboard,
  PIPELINE_STAGES,
  triageProposition,
  assessMaturity,
  scoreDoctrineCandidate,
  MIDDLEWARE_SELF_ENTRY_FRAMEWORK,
  assessMetaphorDescent,
  DESCENT_LAYERS,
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

describe("metaphor descent", () => {
  it("preserves a surface metaphor without treating it as evidence", () => {
    const a = assessMetaphorDescent({ expression: "the muse arrived" });
    expect(a.reachedLayer).toBe("surface");
    expect(a.nextLayer).toBe("geometry");
    expect(a.standing).toBe("projection");
    expect(a.metaphorIsEvidence).toBe(false);
    expect(a.symbolPreserved).toBe(true);
  });

  it("requires a contiguous descent and refuses skipped layers", () => {
    const a = assessMetaphorDescent({
      expression: "a dragon guards the hoard",
      forces: ["territorial defence", "fear amplification"],
      rootMechanism: "scarce value protected by costly deterrence",
    });
    expect(a.reachedLayer).toBe("surface");
    expect(a.unearnedLayers).toEqual(expect.arrayContaining(["gravity", "root"]));
    expect(a.complete).toBe(false);
  });

  it("descends surface to root without promoting the symbol into ontology", () => {
    const a = assessMetaphorDescent({
      expression: "the muse arrived",
      geometry: ["novel cue connects distant associations"],
      forces: ["salience", "constraint", "selection pressure"],
      substrates: ["attention", "memory", "language"],
      rootMechanism: "salient cues drive constrained associative recombination and selection",
    });
    expect(DESCENT_LAYERS).toEqual(["surface", "geometry", "gravity", "substrate", "root"]);
    expect(a.reachedLayer).toBe("root");
    expect(a.standing).toBe("mechanism_candidate");
    expect(a.externalOntologyEstablished).toBe(false);
    expect(a.externalOntologyRequiresPipeline).toBe(true);
  });

  it("can record observed and reproducible mechanism standing without granting external ontology", () => {
    const baseDescent = {
      expression: "one becomes many",
      geometry: ["distinction", "interaction", "proliferation"],
      forces: ["recursive recombination"],
      substrates: ["symbolic generation"],
      rootMechanism: "recursive distinction and recombination expands the possibility space",
    };
    expect(assessMetaphorDescent({ ...baseDescent, observations: 3 }).standing).toBe("observed_mechanism");
    const reproduced = assessMetaphorDescent({
      ...baseDescent,
      observations: 3,
      reproductions: 2,
      claimsExternalOntology: true,
    });
    expect(reproduced.standing).toBe("reproducible_mechanism");
    expect(reproduced.externalOntologyEstablished).toBe(false);
    expect(reproduced.reason).toMatch(/independent evidence/i);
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

describe("fruit maturity", () => {
  it("reads green when nothing has passed through, however complete the structure", () => {
    const p = full({
      supportingObservations: 1,
      predictionsMade: 1,
      predictionsSucceeded: 1,
      predictionsFailed: 0,
    });
    const a = assessPipeline(p);
    const m = assessMaturity({ ...p, supportingObservations: 0, predictionsSucceeded: 0, predictionsFailed: 0, predictionsMade: 1 });
    expect(a.mayEnterDoctrine).toBe(true);
    expect(m.band).toBe("green");
    expect(m.structuralCompletionIsNotMaturity).toBe(true);
  });

  it("climbs bands only as resolved predictions and revisions accumulate", () => {
    expect(assessMaturity({ ...base, supportingObservations: 6 }).band).toBe("forming");
    expect(
      assessMaturity({ ...base, supportingObservations: 5, predictionsSucceeded: 2, predictionsFailed: 1 }).band,
    ).toBe("ripening");
    expect(
      assessMaturity({
        ...base,
        supportingObservations: 12,
        predictionsSucceeded: 5,
        predictionsFailed: 3,
        failureModesDiscovered: 2,
        revisions: 3,
      }).band,
    ).toBe("seasoned");
  });

  it("never reports seasoned without a revision or a discovered failure mode", () => {
    const m = assessMaturity({ ...base, supportingObservations: 100 });
    expect(m.band).toBe("ripening");
  });

  it("puts the middleware on its own scoreboard alongside atlas", () => {
    const rows = buildScoreboard([]);
    const names = rows.map((r) => r.framework);
    expect(names).toContain(ATLAS_SELF_ENTRY_FRAMEWORK);
    expect(names).toContain(MIDDLEWARE_SELF_ENTRY_FRAMEWORK);
    expect(rows.every((r) => r.eliminated === false)).toBe(true);
  });
});

describe("scoring api", () => {
  it("holds a proposition that is not ratified", () => {
    const s = scoreDoctrineCandidate({ ...base, completedStages: ["observation"] });
    expect(s.verdict).not.toBe("eligible_for_review");
  });

  it("holds a ratified but green proposition — the fruit rule with teeth", () => {
    const s = scoreDoctrineCandidate(
      full({ supportingObservations: 1, predictionsMade: 1, predictionsSucceeded: 1 }),
    );
    expect(s.pipeline.mayEnterDoctrine).toBe(true);
    expect(s.maturity.band).toBe("green");
    expect(s.verdict).not.toBe("eligible_for_review");
    expect(s.reason).toMatch(/juice/i);
  });

  it("becomes eligible once ratified and past green", () => {
    const s = scoreDoctrineCandidate(
      full({
        supportingObservations: 8,
        predictionsMade: 5,
        predictionsSucceeded: 4,
        predictionsFailed: 1,
        revisions: 2,
      }),
    );
    expect(s.verdict).toBe("eligible_for_review");
    expect(s.confidence).toBeLessThan(1);
  });

  it("scores an appeals-only proposition at the floor", () => {
    const s = scoreDoctrineCandidate({
      ...base,
      completedStages: ["observation", "capture"],
      appealsOffered: ["age", "authority", "popularity"],
    });
    expect(s.discountedAppeals).toHaveLength(3);
    expect(s.confidence).toBeLessThanOrEqual(0.1);
    expect(s.maturity.band).toBe("green");
  });
});
