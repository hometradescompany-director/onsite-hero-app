// Analyst 4 — Discoverability. "What can people not find?"
//
// Searching is not a problem. Searching repeatedly for the same thing, or
// digging several levels deep before acting, is a map problem, not a user
// problem.

import { sealLensResult, type AnalystLens, type LensDraft, type LensResultV1 } from "../contracts/lens-result.v1";
import { bySubject, cite, groupBy, insufficient, median, MIN_SAMPLE, num, str } from "./shared";

export const discoverabilityLens: AnalystLens = {
  id: "discoverability.friction",
  version: "0.1.0",
  name: "Discoverability",
  question: "What can people not find?",
  blindSpots: [
    "Cannot see whether the person found what they wanted in the end.",
    "Repeat visits may be routine monitoring rather than searching.",
  ],

  analyse(input) {
    const surfaces = bySubject(input, "ui_surface");
    const byId = input.byId;
    const out: LensResultV1[] = [];

    if (surfaces.length < MIN_SAMPLE) {
      return [sealLensResult(this.id, this.version,
        insufficient("discoverability.friction.unknown", "surface visits", surfaces.length,
          "Measuring search repetition and navigation depth before action."),
        byId, input.now)];
    }

    for (const [surface, visits] of groupBy(surfaces, (o) => str(o, "surface"))) {
      const depth = median(visits.map((o) => num(o, "navigation_depth") ?? 0));
      const repeats = median(visits.map((o) => num(o, "repeat_visits_before_action") ?? 0));
      if ((depth ?? 0) < 3 && (repeats ?? 0) < 2) continue;

      const draft: LensDraft = {
        id: `discoverability.friction.${surface}`,
        statement:
          `Reaching "${surface}" took a median of ${depth ?? 0} navigation steps and ` +
          `${repeats ?? 0} return visits before an action was taken.`,
        claimedStanding: "inferred",
        confidence: 0.5,
        severity: (depth ?? 0) >= 4 ? "notable" : "informational",
        evidence: cite(visits.slice(0, 8), "A visit contributing depth and repeat counts."),
        affects: [{ kind: "ui_surface", ref: surface }],
        falsifiedBy:
          "Evidence that people reach this surface intentionally by a shortcut that does not " +
          "register as navigation.",
      };
      out.push(sealLensResult(this.id, this.version, draft, byId, input.now));
    }

    if (out.length === 0) {
      out.push(sealLensResult(this.id, this.version, {
        id: "discoverability.friction.none",
        statement: "No surface showed unusual navigation depth or repeat visiting.",
        claimedStanding: "derived",
        confidence: 0.45,
        severity: "informational",
        evidence: cite(surfaces.slice(0, 5), "A surface reached directly."),
        falsifiedBy: "A surface observed at 3+ steps depth or 2+ repeat visits.",
      }, byId, input.now));
    }
    return out;
  },
};
