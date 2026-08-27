// Analyst 7 — Timing. "Where does work wait?"
//
// Reports waiting, not slowness of people. A long wait is a property of the
// system's shape far more often than of anyone's effort, and this lens is
// written so that its output can never be read as a performance measurement of
// an individual: it groups by STEP, never by person.

import { sealLensResult, type AnalystLens, type LensResultV1 } from "../contracts/lens-result.v1";
import { bySubject, cite, groupBy, insufficient, median, MIN_SAMPLE, num, str } from "./shared";

export const timingLens: AnalystLens = {
  id: "timing.latency",
  version: "0.1.0",
  name: "Timing",
  question: "Where does work wait?",
  blindSpots: [
    "Cannot see waits caused outside the system, such as a supplier or the weather.",
    "Deliberately does not attribute waiting to individuals.",
  ],

  analyse(input) {
    const timings = bySubject(input, "timing");
    const byId = input.byId;
    const out: LensResultV1[] = [];

    if (timings.length < MIN_SAMPLE) {
      return [sealLensResult(this.id, this.version,
        insufficient("timing.latency.unknown", "timing observations", timings.length,
          "Finding the steps where work waits longest."),
        byId, input.now)];
    }

    const perStep = groupBy(timings, (o) => {
      const wf = str(o, "workflow");
      const step = str(o, "step");
      return wf && step ? `${wf} · ${step}` : null;
    });

    const medians: Array<{ step: string; value: number; events: typeof timings }> = [];
    for (const [step, events] of perStep) {
      const value = median(events.map((o) => num(o, "wait_minutes") ?? 0));
      if (value !== null) medians.push({ step, value, events });
    }
    medians.sort((a, b) => b.value - a.value);

    const overall = median(medians.map((m) => m.value)) ?? 0;

    for (const entry of medians.slice(0, 3)) {
      if (entry.value <= overall * 1.5 || entry.value < 30) continue;
      out.push(sealLensResult(this.id, this.version, {
        id: `timing.latency.${entry.step}`,
        statement:
          `Work waits a median of ${Math.round(entry.value)} minutes at "${entry.step}" — ` +
          `${(entry.value / Math.max(overall, 1)).toFixed(1)}× the median across all observed steps.`,
        claimedStanding: "derived",
        confidence: 0.6,
        severity: entry.value >= overall * 3 ? "pressing" : "notable",
        evidence: cite(entry.events.slice(0, 8), "A measured wait at this step."),
        affects: [{ kind: "workflow", ref: entry.step.split(" · ")[0]! }],
        falsifiedBy:
          "Evidence that the wait is an intended cure/curing/approval period rather than queueing.",
        coverageGaps: [{
          field: "wait_cause",
          absence: "never-existed",
          note: "Timestamps record duration, never the reason for it.",
          wouldEnable: "Separating a queue from a deliberate hold.",
        }],
      }, byId, input.now));
    }

    if (out.length === 0) {
      out.push(sealLensResult(this.id, this.version, {
        id: "timing.latency.even",
        statement: `Waiting is evenly distributed across ${perStep.size} observed steps; no outlier.`,
        claimedStanding: "derived",
        confidence: 0.5,
        severity: "informational",
        evidence: cite(timings.slice(0, 5), "A measured wait within the normal range."),
        falsifiedBy: "A step whose median wait exceeds 1.5× the overall median.",
      }, byId, input.now));
    }
    return out;
  },
};
