// Analyst 1 — Workflow. "Where does the same work get done twice?"
//
// Looks at observed record transitions and finds statuses that are re-entered
// after having been left. Rework is not failure; it is a signal that a step is
// being asked to carry more than it can.

import { sealLensResult, type AnalystLens, type LensDraft, type LensResultV1 } from "../contracts/lens-result.v1";
import { bySubject, cite, groupBy, insufficient, MIN_SAMPLE, str } from "./shared";

export const workflowReworkLens: AnalystLens = {
  id: "workflow.rework",
  version: "0.1.0",
  name: "Workflow",
  question: "Where does the same work get done twice?",
  blindSpots: [
    "Cannot see work done outside the observed system (phone calls, site visits).",
    "A backwards transition may be correct practice, not waste. Eyes cannot tell.",
  ],

  analyse(input) {
    const transitions = bySubject(input, "record_transition");
    const byId = input.byId;
    const out: LensResultV1[] = [];

    if (transitions.length < MIN_SAMPLE) {
      return [
        sealLensResult(
          this.id, this.version,
          insufficient("workflow.rework.unknown", "workflow transitions", transitions.length,
            "Counting how often a step is re-entered after being completed."),
          byId, input.now,
        ),
      ];
    }

    const perWorkflow = groupBy(transitions, (o) => str(o, "workflow"));

    for (const [workflow, events] of perWorkflow) {
      const backwards = events.filter((o) => o.facts["backwards"] === true);
      if (backwards.length === 0) continue;

      const rate = backwards.length / events.length;
      const steps = [...new Set(backwards.map((o) => str(o, "to_status")).filter(Boolean))];

      const draft: LensDraft = {
        id: `workflow.rework.${workflow}`,
        statement:
          `In "${workflow}", ${backwards.length} of ${events.length} observed transitions ` +
          `moved backwards, re-entering ${steps.join(", ")}.`,
        // Counting is deterministic, so this is at most derived — but whether
        // that counts as *rework* is a judgement, hence inferred.
        claimedStanding: rate >= 0.25 ? "inferred" : "derived",
        confidence: Math.min(0.7, rate + 0.2),
        severity: rate >= 0.3 ? "pressing" : rate >= 0.15 ? "notable" : "informational",
        evidence: cite(backwards.slice(0, 8), "A transition that returned to an earlier status."),
        affects: [{ kind: "workflow", ref: workflow }],
        falsifiedBy:
          "Observing that these backwards moves are a deliberate review step rather than " +
          "correction of earlier work.",
        coverageGaps: [
          {
            field: "reason_for_transition",
            absence: "never-existed",
            note: "The source records that status changed, not why.",
            wouldEnable: "Separating deliberate review loops from genuine rework.",
          },
        ],
      };
      out.push(sealLensResult(this.id, this.version, draft, byId, input.now));
    }

    if (out.length === 0) {
      out.push(
        sealLensResult(
          this.id, this.version,
          {
            id: "workflow.rework.none",
            statement: `No backwards transitions observed across ${transitions.length} transitions.`,
            claimedStanding: "derived",
            confidence: 0.5,
            severity: "informational",
            evidence: cite(transitions.slice(0, 5), "A forward-only transition."),
            falsifiedBy: "A single observed backwards transition.",
          },
          byId, input.now,
        ),
      );
    }
    return out;
  },
};
