// Analyst 8 — Provenance gap. "What do we believe without knowing why?"
//
// This is the lens that watches Eyes itself. It reads the typed absences other
// observations declare and reports what the whole evidence base cannot account
// for. Its most valuable output is usually an `unknown`, and that is the point:
// absence is typed, never silent.

import { sealLensResult, type AnalystLens, type LensResultV1 } from "../contracts/lens-result.v1";
import { cite, groupBy } from "./shared";
import type { AbsenceKind } from "../contracts/standing";

const ABSENCE_MEANING: Readonly<Record<AbsenceKind, string>> = {
  "never-existed": "was never recorded anywhere",
  "cannot-locate": "exists somewhere Eyes cannot reach",
  "not-yet-declared": "has not been declared yet",
  superseded: "was replaced and the earlier value is gone",
  "provenance-lost": "is present but its origin is unrecoverable",
  "status-unknown": "may or may not exist; Eyes cannot tell",
};

export const provenanceGapLens: AnalystLens = {
  id: "provenance.gap",
  version: "0.1.0",
  name: "Provenance gap",
  question: "What do we believe without knowing why?",
  blindSpots: [
    "Can only report absences that an adapter was honest enough to declare.",
    "An undeclared absence is invisible — the deepest blind spot in the system.",
  ],

  analyse(input) {
    const byId = input.byId;
    const out: LensResultV1[] = [];
    const withoutOrigin = input.observations.filter(
      (o) => o.subject === "record" && o.facts["has_origin"] === false,
    );

    const allAbsences = input.observations.flatMap((o) =>
      o.absent.map((a) => ({ observation: o, absence: a })),
    );

    if (input.observations.length === 0) {
      return [sealLensResult(this.id, this.version, {
        id: "provenance.gap.empty",
        statement: "Eyes has observed nothing, so it can account for nothing.",
        claimedStanding: "unknown",
        severity: "informational",
        evidence: [],
      }, byId, input.now)];
    }

    for (const [kind, entries] of groupBy(allAbsences, (e) => e.absence.absence)) {
      const fields = [...new Set(entries.map((e) => e.absence.field))];
      out.push(sealLensResult(this.id, this.version, {
        id: `provenance.gap.${kind}`,
        statement:
          `${entries.length} observation(s) declared that ${fields.slice(0, 4).join(", ")} ` +
          `${ABSENCE_MEANING[kind as AbsenceKind] ?? "is unavailable"}.`,
        claimedStanding: "observed",
        confidence: 0.8,
        severity: kind === "provenance-lost" ? "notable" : "informational",
        evidence: cite(entries.map((e) => e.observation).slice(0, 8), "Declared a typed absence."),
        falsifiedBy: "An adapter gaining authorised access to the missing field.",
      }, byId, input.now));
    }

    if (withoutOrigin.length > 0) {
      const rate = withoutOrigin.length / input.observations.length;
      out.push(sealLensResult(this.id, this.version, {
        id: "provenance.gap.origin",
        statement:
          `${withoutOrigin.length} observed records carry no recoverable origin ` +
          `(${Math.round(rate * 100)}% of everything observed). Their values are usable but ` +
          "not explainable.",
        claimedStanding: "derived",
        confidence: 0.7,
        severity: rate > 0.3 ? "pressing" : "notable",
        evidence: cite(withoutOrigin.slice(0, 8), "A record observed with no origin reference."),
        falsifiedBy: "Discovering an audit log in the source that reconstructs these origins.",
      }, byId, input.now));
    }

    if (out.length === 0) {
      out.push(sealLensResult(this.id, this.version, {
        id: "provenance.gap.accounted",
        statement:
          `Every one of the ${input.observations.length} observations declares its source and ` +
          "no typed absences were raised.",
        claimedStanding: "observed",
        confidence: 0.7,
        severity: "informational",
        evidence: cite(input.observations.slice(0, 5), "A fully attributed observation."),
        falsifiedBy: "One observation carrying an undeclared gap.",
      }, byId, input.now));
    }
    return out;
  },
};
