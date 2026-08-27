// Analyst 6 — Reconciliation. "Where do two systems disagree about the same
// thing?"
//
// CRITICAL BOUNDARY: this lens reports disagreement. It never resolves it.
// Picking a winner would make Eyes the authority over data it does not own —
// exactly the failure the read-only contract exists to prevent.

import { sealLensResult, type AnalystLens, type LensResultV1 } from "../contracts/lens-result.v1";
import { bySubject, cite, groupBy, insufficient, MIN_SAMPLE, str } from "./shared";

export const reconciliationLens: AnalystLens = {
  id: "reconciliation.cross_system",
  version: "0.1.0",
  name: "Reconciliation",
  question: "Where do two systems disagree about the same thing?",
  blindSpots: [
    "Cannot decide which system is right. That authority belongs to the owner of the record.",
    "Matching is only as good as the shared key; unmatched is not the same as missing.",
  ],

  analyse(input) {
    const links = bySubject(input, "cross_system_link");
    const byId = input.byId;
    const out: LensResultV1[] = [];

    if (links.length < MIN_SAMPLE) {
      return [sealLensResult(this.id, this.version,
        insufficient("reconciliation.cross_system.unknown", "cross-system links", links.length,
          "Comparing the same object as represented in two systems."),
        byId, input.now)];
    }

    const pairs = groupBy(links, (o) => {
      const a = str(o, "system_a");
      const b = str(o, "system_b");
      return a && b ? `${a} ↔ ${b}` : null;
    });

    for (const [pair, events] of pairs) {
      const unmatched = events.filter((o) => o.facts["matched"] === false);
      const divergent = events.filter((o) => Boolean(str(o, "divergent_field")));
      if (unmatched.length === 0 && divergent.length === 0) continue;

      const fields = [...new Set(divergent.map((o) => str(o, "divergent_field")).filter(Boolean))];

      out.push(sealLensResult(this.id, this.version, {
        id: `reconciliation.cross_system.${pair}`,
        statement:
          `Between ${pair}: ${unmatched.length} of ${events.length} objects had no counterpart, ` +
          `and ${divergent.length} disagreed on ${fields.join(", ") || "at least one field"}. ` +
          "Eyes does not judge which side is correct.",
        claimedStanding: "derived",
        confidence: 0.65,
        severity: divergent.length >= 3 ? "pressing" : "notable",
        evidence: cite(
          [...unmatched, ...divergent].slice(0, 10),
          "A cross-system comparison that did not agree.",
        ),
        affects: [{ kind: "system_link", ref: pair }],
        falsifiedBy:
          "Learning the two systems are intentionally different views and are not expected " +
          "to agree on these fields.",
        contradictions: divergent.slice(0, 5).map((o) => ({
          statement: `Both systems claim authority over "${str(o, "divergent_field")}".`,
          betweenObservationIds: [o.id],
          note: "Two writers, one field. Ownership is undeclared.",
        })),
        coverageGaps: [{
          field: "declared_field_ownership",
          absence: "not-yet-declared",
          note: "No declaration exists of which system owns which field.",
          wouldEnable: "Turning a disagreement report into a resolvable reconciliation.",
        }],
      }, byId, input.now));
    }

    if (out.length === 0) {
      out.push(sealLensResult(this.id, this.version, {
        id: "reconciliation.cross_system.agree",
        statement: `All ${links.length} observed cross-system links matched and agreed.`,
        claimedStanding: "derived",
        confidence: 0.5,
        severity: "informational",
        evidence: cite(links.slice(0, 5), "A matched, agreeing link."),
        falsifiedBy: "One unmatched or divergent link.",
      }, byId, input.now));
    }
    return out;
  },
};
