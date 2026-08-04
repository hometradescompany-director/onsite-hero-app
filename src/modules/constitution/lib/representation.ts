// C16 §24 — Representation is not reality.
//
// Every Atlas projection, simulation, score, map, identity model or forecast
// must visibly carry its own uncertainty before it may be surfaced.
// Atlas does not trust itself merely because it produced an answer.

import type { ProjectionEnvelope, RepresentationAssessment, UncertaintyField } from "../types";

export const REQUIRED_UNCERTAINTY_FIELDS: readonly UncertaintyField[] = [
  "known_facts",
  "assumptions",
  "model_boundaries",
  "missing_variables",
  "data_age",
  "confidence",
  "alternative_interpretations",
  "falsifiers",
];

export function assessRepresentation(envelope: ProjectionEnvelope): RepresentationAssessment {
  const missing = REQUIRED_UNCERTAINTY_FIELDS.filter((f) => envelope.declared[f] !== true);

  return {
    projection: envelope.projection,
    publishable: missing.length === 0,
    missing,
    reason:
      missing.length === 0
        ? "Projection preserves its own uncertainty and may be surfaced."
        : `Projection withheld: ${missing.length} uncertainty field(s) undeclared (${missing.join(", ")}). ` +
          "Representation is not reality.",
  };
}
