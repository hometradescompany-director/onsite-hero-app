// Analyst 2 — Data quality. "Which fields are unreliable, and does it matter?"
//
// Deliberately reports two different things and never conflates them:
//   * emptiness  — the field is not filled
//   * divergence — the field is filled, inconsistently

import { sealLensResult, type AnalystLens, type LensDraft, type LensResultV1 } from "../contracts/lens-result.v1";
import { bySubject, cite, groupBy, insufficient, MIN_SAMPLE, num, str } from "./shared";

export const dataQualityLens: AnalystLens = {
  id: "data.quality",
  version: "0.1.0",
  name: "Data quality",
  question: "Which fields are unreliable, and does anyone actually depend on them?",
  blindSpots: [
    "An empty field may be correctly empty. Eyes does not know the business rule.",
    "Cannot see field values, only whether they are populated and how many shapes they take.",
  ],

  analyse(input) {
    const fields = bySubject(input, "field");
    const byId = input.byId;
    const out: LensResultV1[] = [];

    if (fields.length < MIN_SAMPLE) {
      return [sealLensResult(this.id, this.version,
        insufficient("data.quality.unknown", "field observations", fields.length,
          "Measuring fill rates and format divergence per field."),
        byId, input.now)];
    }

    const perField = groupBy(fields, (o) => {
      const kind = str(o, "record_kind");
      const field = str(o, "field");
      return kind && field ? `${kind}.${field}` : null;
    });

    for (const [key, observations] of perField) {
      const filled = observations.filter((o) => o.facts["populated"] === true);
      const fillRate = filled.length / observations.length;
      const variants = Math.max(
        0,
        ...observations.map((o) => num(o, "format_variants") ?? 0),
      );

      if (fillRate < 0.7) {
        const draft: LensDraft = {
          id: `data.quality.empty.${key}`,
          statement:
            `"${key}" is populated in ${Math.round(fillRate * 100)}% of ${observations.length} ` +
            "observed records.",
          claimedStanding: "derived",
          confidence: 0.6,
          severity: fillRate < 0.4 ? "notable" : "informational",
          evidence: cite(observations.slice(0, 8), "A record where this field was checked."),
          affects: [{ kind: "record_kind", ref: key.split(".")[0]! }],
          falsifiedBy: "Learning the field is optional by design, making the fill rate irrelevant.",
          coverageGaps: [{
            field: "field_requiredness",
            absence: "never-existed",
            note: "Eyes cannot see whether the source marks this field as required.",
            wouldEnable: "Saying whether a low fill rate is a problem or correct behaviour.",
          }],
        };
        out.push(sealLensResult(this.id, this.version, draft, byId, input.now));
      }

      if (variants >= 3) {
        const draft: LensDraft = {
          id: `data.quality.divergent.${key}`,
          statement: `"${key}" is filled, but in ${variants} distinct formats.`,
          claimedStanding: "derived",
          confidence: 0.65,
          severity: "notable",
          evidence: cite(observations.slice(0, 8), "A record contributing a format variant."),
          affects: [{ kind: "record_kind", ref: key.split(".")[0]! }],
          falsifiedBy: "Confirming the variants are equivalent and the consumer normalises them.",
        };
        out.push(sealLensResult(this.id, this.version, draft, byId, input.now));
      }
    }

    if (out.length === 0) {
      out.push(sealLensResult(this.id, this.version, {
        id: "data.quality.clean",
        statement: `No fill-rate or format problems found across ${perField.size} observed fields.`,
        claimedStanding: "derived",
        confidence: 0.5,
        severity: "informational",
        evidence: cite(fields.slice(0, 5), "A field observed as populated and consistent."),
        falsifiedBy: "Any field observed below 70% fill or with 3+ formats.",
      }, byId, input.now));
    }
    return out;
  },
};
