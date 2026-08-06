import { describe, expect, it } from "vitest";
import { scoreDoctrineCandidate } from "../lib/score";
import { compareScores } from "../lib/replay";
import type { PropositionRecord } from "../types";

const base: PropositionRecord = {
  id: "p1",
  claim: "Events precede state.",
  completedStages: ["observation"],
  supportingObservations: 2,
};

describe("compareScores", () => {
  it("reports no movement when the same payload is replayed", () => {
    const a = scoreDoctrineCandidate(base);
    const b = scoreDoctrineCandidate(base);
    const c = compareScores(a, b);
    expect(c.changed).toBe(false);
    expect(c.summary).toContain("No movement");
  });

  it("reports movement when evidence accumulates", () => {
    const before = scoreDoctrineCandidate(base);
    const after = scoreDoctrineCandidate({
      ...base,
      supportingObservations: 40,
      predictionsMade: 6,
      predictionsSucceeded: 4,
      predictionsFailed: 2,
      failureModesDiscovered: 3,
      revisions: 2,
    });
    const c = compareScores(before, after);
    expect(c.changed).toBe(true);
    expect(c.propositionId).toBe("p1");
    expect(c.evidenceWeight.delta).toBeGreaterThan(0);
    expect(["improved", "unchanged"]).toContain(c.maturityBand.direction);
  });

  it("never mutates either reading", () => {
    const a = scoreDoctrineCandidate(base);
    const snapshot = JSON.stringify(a);
    compareScores(a, scoreDoctrineCandidate({ ...base, supportingObservations: 9 }));
    expect(JSON.stringify(a)).toBe(snapshot);
  });
});
