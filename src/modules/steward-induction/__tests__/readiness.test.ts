import { describe, it, expect } from "vitest";
import { computeReadiness } from "../lib/readiness";
import type { ReadinessInput } from "../types";

const now = new Date().toISOString();
const dayAgo = new Date(Date.now() - 86400000).toISOString();
const yearAgo = new Date(Date.now() - 366 * 86400000).toISOString();

function makeInput(partial: Partial<ReadinessInput> = {}): ReadinessInput {
  return {
    observations: [],
    kinds: {},
    thresholds: {},
    ...partial,
  };
}

const KINDS: ReadinessInput["kinds"] = {
  "job.completed": { weight: 5, window_days: 365 },
  "quote.accepted": { weight: 3, window_days: 365 },
};

const THRESHOLDS: ReadinessInput["thresholds"] = {
  candidate: { min_score: 10 },
  aspirant: { min_score: 10 },
  steward: { min_score: 25 },
  elder: { min_score: 75 },
};

describe("computeReadiness", () => {
  it("returns hold when no observations exist", () => {
    const result = computeReadiness(makeInput({ kinds: KINDS, thresholds: THRESHOLDS }));
    expect(result.recommendation).toBe("hold");
    expect(result.score).toBe(0);
    expect(result.recommendedStanding).toBeNull();
  });

  it("sums weighted observations", () => {
    const result = computeReadiness(
      makeInput({
        observations: [
          { event_name: "job.completed", score_value: 1, occurred_at: dayAgo },
          { event_name: "job.completed", score_value: 1, occurred_at: dayAgo },
          { event_name: "quote.accepted", score_value: 1, occurred_at: dayAgo },
        ],
        kinds: KINDS,
        thresholds: THRESHOLDS,
      }),
    );
    expect(result.score).toBe(13); // 2*5 + 1*3
    expect(result.recommendation).toBe("candidate");
    expect(result.recommendedStanding).toBe("aspirant");
  });

  it("ignores unknown event kinds", () => {
    const result = computeReadiness(
      makeInput({
        observations: [{ event_name: "unknown.event", score_value: 100, occurred_at: dayAgo }],
        kinds: KINDS,
        thresholds: THRESHOLDS,
      }),
    );
    expect(result.score).toBe(0);
  });

  it("excludes observations outside the window", () => {
    const result = computeReadiness(
      makeInput({
        observations: [
          { event_name: "job.completed", score_value: 1, occurred_at: dayAgo },
          { event_name: "job.completed", score_value: 1, occurred_at: yearAgo },
        ],
        kinds: KINDS,
        thresholds: THRESHOLDS,
      }),
    );
    expect(result.score).toBe(5);
  });

  it("recommends ready when steward threshold is crossed", () => {
    const result = computeReadiness(
      makeInput({
        observations: [
          { event_name: "job.completed", score_value: 5, occurred_at: dayAgo },
          { event_name: "quote.accepted", score_value: 1, occurred_at: dayAgo },
        ],
        kinds: KINDS,
        thresholds: THRESHOLDS,
      }),
    );
    expect(result.score).toBe(28); // 5*5 + 1*3
    expect(result.recommendation).toBe("ready");
    expect(result.recommendedStanding).toBe("steward");
  });

  it("caps at elder when elder threshold is crossed", () => {
    const result = computeReadiness(
      makeInput({
        observations: [{ event_name: "job.completed", score_value: 20, occurred_at: dayAgo }],
        kinds: KINDS,
        thresholds: THRESHOLDS,
      }),
    );
    expect(result.score).toBe(100);
    expect(result.recommendation).toBe("ready");
    expect(result.recommendedStanding).toBe("elder");
  });

  it("returns contributions grouped by event name", () => {
    const result = computeReadiness(
      makeInput({
        observations: [
          { event_name: "job.completed", score_value: 1, occurred_at: dayAgo },
          { event_name: "quote.accepted", score_value: 2, occurred_at: dayAgo },
        ],
        kinds: KINDS,
        thresholds: THRESHOLDS,
      }),
    );
    expect(result.contributions["job.completed"]).toBe(5);
    expect(result.contributions["quote.accepted"]).toBe(6);
  });

  it("handles missing trust and attention signals gracefully", () => {
    const result = computeReadiness(makeInput());
    expect(result.reason).toContain("below the candidate threshold");
  });
});
