import { describe, expect, test } from "bun:test";

import { fieldContext, magnitude, slice0Gate, timingReport } from "./sample-stats";

describe("timingReport", () => {
  test("a steady 50 Hz stream reports 50 Hz and no jitter", () => {
    const t = Array.from({ length: 101 }, (_, i) => 1_000 + i * 20_000_000);
    const r = timingReport(t);
    expect(r.achievedHz).toBeCloseTo(50, 6);
    expect(r.jitterMs).toBeCloseTo(0, 6);
    expect(r.maxGapMs).toBeCloseTo(20, 6);
    expect(r.nonMonotonic).toBe(0);
  });

  test("a timestamp that goes backwards or repeats is counted, never hidden", () => {
    const r = timingReport([10, 20, 20, 15, 30]);
    expect(r.nonMonotonic).toBe(2);
  });

  test("a dropped stretch shows up as the largest gap", () => {
    const r = timingReport([0, 20_000_000, 40_000_000, 540_000_000]);
    expect(r.maxGapMs).toBeCloseTo(500, 6);
  });

  test("fewer than two samples gives no rate rather than a made-up one", () => {
    expect(timingReport([]).achievedHz).toBeNull();
    expect(timingReport([5]).achievedHz).toBeNull();
  });
});

describe("field", () => {
  test("magnitude of 3-4-12 is 13", () => {
    expect(magnitude(3, 4, 12)).toBe(13);
  });

  test("a missing axis gives no magnitude", () => {
    expect(magnitude(1, Number.NaN, 2)).toBeNull();
  });

  test("readings outside Earth's range are labelled as interference or shielding", () => {
    expect(fieldContext(48)).toBe("typical_ambient");
    expect(fieldContext(400)).toBe("strong_interference");
    expect(fieldContext(5)).toBe("weak_or_shielded");
  });
});

describe("slice 0 gate", () => {
  const good = { sensorsListed: 12, achievedHz: 49.8, nonMonotonic: 0, noticeShown: true, collectedWhileHidden: 300 };

  test("passes only when every line holds", () => {
    expect(slice0Gate(good).every((l) => l.passed)).toBe(true);
  });

  test("no samples while hidden fails the background line", () => {
    const lines = slice0Gate({ ...good, collectedWhileHidden: 0 });
    expect(lines.find((l) => l.id === "background")?.passed).toBe(false);
  });

  test("one non-monotonic timestamp fails the timestamp line", () => {
    const lines = slice0Gate({ ...good, nonMonotonic: 1 });
    expect(lines.find((l) => l.id === "timestamps")?.passed).toBe(false);
  });

  test("no notification fails the notice line", () => {
    const lines = slice0Gate({ ...good, noticeShown: false });
    expect(lines.find((l) => l.id === "notice")?.passed).toBe(false);
  });
});
