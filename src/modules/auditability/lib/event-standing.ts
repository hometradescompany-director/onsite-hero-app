// Epistemic standing of a system event — pure.
//
// Native Atlas runtime events are witnessed by Atlas and remain `observed`.
// Historically reconstructed events are NOT witnessed: they carry their own
// standing in the payload and must never be presented as observed. An
// arbitrary payload can only ever LOWER standing, never claim `observed`.

import { standing, type EpistemicStanding } from "../types";

const HISTORICAL_ZONES = new Set(["external", "boundary"]);

const LOWERED: Record<string, EpistemicStanding> = {
  derived: standing("inferred", "historical_reconstruction", null),
  asserted: standing("expected", "historical_reconstruction", null),
  unknown: standing(
    "unobserved",
    "historical_reconstruction",
    null,
    "historical claim of unknown standing",
  ),
};

export function standingForEvent(
  payload: unknown,
  fallbackProvenance = "system_events",
): EpistemicStanding {
  if (typeof payload !== "object" || payload === null) {
    return standing("observed", fallbackProvenance, 1);
  }
  const p = payload as Record<string, unknown>;
  if (p["historical_reconstruction"] !== true) {
    return standing("observed", fallbackProvenance, 1);
  }

  const zone = typeof p["zone"] === "string" ? p["zone"] : "";
  const claimed = typeof p["standing"] === "string" ? p["standing"] : "";
  const confidence = typeof p["confidence"] === "number" ? p["confidence"] : null;

  if (!HISTORICAL_ZONES.has(zone) || !(claimed in LOWERED)) {
    return standing(
      "unobserved",
      "historical_reconstruction",
      null,
      "historical event declared an invalid zone or standing",
    );
  }

  const base = LOWERED[claimed] as EpistemicStanding;
  return { ...base, confidence };
}
