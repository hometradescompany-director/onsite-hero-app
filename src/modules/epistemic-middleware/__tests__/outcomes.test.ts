import { describe, expect, it } from "vitest";
import { applyOutcomes, assessMaturity, tallyOutcomes } from "../index";
import type { PropositionOutcome, PropositionRecord } from "../index";

const base: PropositionRecord = {
  id: "p1",
  claim: "Outcomes should raise maturity.",
  completedStages: [],
};

const outcomes: PropositionOutcome[] = [
  { propositionId: "p1", kind: "prediction_succeeded", occurredAt: "2026-01-01T00:00:00Z" },
  { propositionId: "p1", kind: "prediction_failed", occurredAt: "2026-02-01T00:00:00Z" },
  { propositionId: "p1", kind: "failure_mode_discovered", occurredAt: "2026-03-01T00:00:00Z" },
  { propositionId: "p1", kind: "revision", occurredAt: "2026-03-02T00:00:00Z" },
  { propositionId: "other", kind: "revision" },
];

describe("outcomes ledger", () => {
  it("ignores outcomes belonging to other propositions", () => {
    expect(applyOutcomes(base, outcomes).revisions).toBe(1);
  });

  it("never lets predictionsMade fall below what reality resolved", () => {
    expect(applyOutcomes(base, outcomes).predictionsMade).toBe(2);
  });

  it("adds on top of counts the steward already asserted", () => {
    const withPrior = applyOutcomes({ ...base, revisions: 2 }, outcomes);
    expect(withPrior.revisions).toBe(3);
  });

  it("stamps last reviewed from the latest real occurrence", () => {
    expect(applyOutcomes(base, outcomes).lastReviewedAt).toBe("2026-03-02T00:00:00Z");
  });

  it("raises evidence weight out of green", () => {
    expect(assessMaturity(base).band).toBe("green");
    expect(assessMaturity(applyOutcomes(base, outcomes)).band).not.toBe("green");
  });

  it("tallies by kind", () => {
    expect(tallyOutcomes(outcomes).prediction_failed).toBe(1);
    expect(tallyOutcomes([]).revision).toBe(0);
  });

  it("returns the record untouched when nothing was recorded", () => {
    expect(applyOutcomes(base, [])).toBe(base);
  });
});
