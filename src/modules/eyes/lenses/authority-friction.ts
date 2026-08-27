// Analyst 5 — Permissions. "Where does authority block legitimate work?"
//
// This lens is deliberately conservative. A denial is usually the control
// working. The signal worth surfacing is a denial FOLLOWED BY a workaround:
// that is the shape of a rule people have decided to route around, which is
// both a productivity cost and a security exposure.
//
// It never recommends widening access. Reporting a pattern is not proposing a
// grant; authority changes belong to the authority module and a human.

import { sealLensResult, type AnalystLens, type LensDraft, type LensResultV1 } from "../contracts/lens-result.v1";
import { bySubject, cite, groupBy, insufficient, MIN_SAMPLE, str } from "./shared";

export const authorityFrictionLens: AnalystLens = {
  id: "authority.friction",
  version: "0.1.0",
  name: "Permissions",
  question: "Where does authority block work, and where is it being routed around?",
  blindSpots: [
    "Cannot see whether a denial was correct. Correctness is a governance question.",
    "A 'workaround' may be a legitimate alternate path.",
  ],

  analyse(input) {
    const outcomes = bySubject(input, "permission_outcome");
    const byId = input.byId;
    const out: LensResultV1[] = [];

    if (outcomes.length < MIN_SAMPLE) {
      return [sealLensResult(this.id, this.version,
        insufficient("authority.friction.unknown", "permission outcomes", outcomes.length,
          "Detecting denials that are consistently followed by a workaround."),
        byId, input.now)];
    }

    for (const [role, events] of groupBy(outcomes, (o) => str(o, "role"))) {
      const denials = events.filter((o) => str(o, "outcome") === "denied");
      const routed = denials.filter((o) => o.facts["workaround_followed"] === true);
      if (denials.length === 0) continue;

      if (routed.length > 0) {
        out.push(sealLensResult(this.id, this.version, {
          id: `authority.friction.workaround.${role}`,
          statement:
            `"${role}" was denied ${denials.length} times; in ${routed.length} of those a ` +
            "different path was taken immediately afterwards that achieved a similar outcome.",
          claimedStanding: "inferred",
          confidence: 0.55,
          severity: "pressing",
          evidence: cite(routed.slice(0, 8), "A denial followed by an alternate successful path."),
          affects: [{ kind: "role", ref: role }],
          falsifiedBy:
            "Confirmation that the alternate path is an approved route with equivalent controls.",
          coverageGaps: [{
            field: "denial_justification",
            absence: "provenance-lost",
            note: "Eyes sees the outcome, not the policy that produced it.",
            wouldEnable: "Saying whether the control or the workaround is the defect.",
          }],
        } satisfies LensDraft, byId, input.now));
      } else {
        out.push(sealLensResult(this.id, this.version, {
          id: `authority.friction.denials.${role}`,
          statement: `"${role}" hit ${denials.length} denials with no observed workaround.`,
          claimedStanding: "derived",
          confidence: 0.5,
          severity: "informational",
          evidence: cite(denials.slice(0, 6), "A denial with no subsequent alternate path."),
          affects: [{ kind: "role", ref: role }],
          falsifiedBy: "Observing an alternate path taken outside the adapter's view.",
        } satisfies LensDraft, byId, input.now));
      }
    }

    if (out.length === 0) {
      out.push(sealLensResult(this.id, this.version, {
        id: "authority.friction.none",
        statement: `No denials observed across ${outcomes.length} permission outcomes.`,
        claimedStanding: "derived",
        confidence: 0.45,
        severity: "informational",
        evidence: cite(outcomes.slice(0, 5), "An allowed permission outcome."),
        falsifiedBy: "A single observed denial.",
      }, byId, input.now));
    }
    return out;
  },
};
