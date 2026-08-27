// Analyst 3 — Handoff. "Where does context get dropped between people?"
//
// The most expensive losses in a trade business are not lost records; they are
// lost context at the seam between two roles.

import { sealLensResult, type AnalystLens, type LensDraft, type LensResultV1 } from "../contracts/lens-result.v1";
import { bySubject, cite, groupBy, insufficient, median, MIN_SAMPLE, num, str } from "./shared";

export const handoffContinuityLens: AnalystLens = {
  id: "handoff.continuity",
  version: "0.1.0",
  name: "Handoff",
  question: "Where does context get dropped between people?",
  blindSpots: [
    "Context carried verbally or by text message is invisible to Eyes.",
    "A dropped field may have been irrelevant to the receiving role.",
  ],

  analyse(input) {
    const handoffs = bySubject(input, "handoff");
    const byId = input.byId;
    const out: LensResultV1[] = [];

    if (handoffs.length < MIN_SAMPLE) {
      return [sealLensResult(this.id, this.version,
        insufficient("handoff.continuity.unknown", "handoffs", handoffs.length,
          "Measuring how often context survives a role-to-role handoff."),
        byId, input.now)];
    }

    const seams = groupBy(handoffs, (o) => {
      const from = str(o, "from_role");
      const to = str(o, "to_role");
      return from && to ? `${from} → ${to}` : null;
    });

    for (const [seam, events] of seams) {
      const dropped = events.filter((o) => o.facts["context_carried"] === false);
      if (dropped.length === 0) continue;
      const rate = dropped.length / events.length;
      const gap = median(events.map((o) => num(o, "gap_minutes") ?? 0).filter((n) => n > 0));

      const draft: LensDraft = {
        id: `handoff.continuity.${seam}`,
        statement:
          `At the ${seam} handoff, context did not travel with the work in ${dropped.length} ` +
          `of ${events.length} observed cases` +
          (gap ? `; median gap before pickup was ${Math.round(gap)} minutes.` : "."),
        claimedStanding: "inferred",
        confidence: Math.min(0.7, 0.3 + rate * 0.5),
        severity: rate >= 0.4 ? "pressing" : "notable",
        evidence: cite(dropped.slice(0, 8), "A handoff observed with no context attached."),
        affects: [
          { kind: "role", ref: seam.split(" → ")[0]! },
          { kind: "role", ref: seam.split(" → ")[1]! },
        ],
        falsifiedBy:
          "Evidence that the receiving role obtains the same context through a channel " +
          "Eyes cannot see, such as a phone call.",
        coverageGaps: [{
          field: "out_of_band_communication",
          absence: "cannot-locate",
          note: "Verbal and SMS handovers are outside every authorised adapter.",
          wouldEnable: "Distinguishing a real context loss from an unobserved channel.",
        }],
      };
      out.push(sealLensResult(this.id, this.version, draft, byId, input.now));
    }

    if (out.length === 0) {
      out.push(sealLensResult(this.id, this.version, {
        id: "handoff.continuity.intact",
        statement: `Context travelled with the work in all ${handoffs.length} observed handoffs.`,
        claimedStanding: "derived",
        confidence: 0.5,
        severity: "informational",
        evidence: cite(handoffs.slice(0, 5), "A handoff observed carrying its context."),
        falsifiedBy: "A single observed handoff arriving without context.",
      }, byId, input.now));
    }
    return out;
  },
};
