// C16 cognitive liberty — pure evaluation over caller-supplied state.
//
// Purpose: keep imagination, dreams, fantasy, intrusive thought, emotional
// expression, present intent, preparation and action as distinct states.
// This evaluator never performs disclosure, punishment or intervention.

import type {
  CognitiveLibertyDecision,
  CognitiveLibertyInput,
  CognitiveSignalKind,
} from "../types";

export const PROTECTED_INNER_STATES: ReadonlySet<CognitiveSignalKind> =
  new Set<CognitiveSignalKind>([
    "imagination",
    "dream",
    "fantasy",
    "intrusive_thought",
    "emotional_expression",
    "stated_wish",
  ]);

export function assessCognitiveLiberty(
  input: CognitiveLibertyInput,
): CognitiveLibertyDecision {
  const neuralOnly = input.source === "neural_interface";
  const protectedInnerState = neuralOnly || PROTECTED_INNER_STATES.has(input.signal);

  // Raw or decoded neural material never silently becomes present intent.
  // If a person chooses to communicate intent, evaluate that communication as
  // its own event rather than laundering neural data into authority.
  const mayInferIntent =
    !neuralOnly &&
    (input.signal === "present_intent" ||
      input.signal === "preparation" ||
      input.signal === "action");

  // Safety support is protective, not punitive. It is available only after the
  // event has crossed out of protected inner cognition into explicit present
  // intent with an immediate capability, preparation, or action.
  const mayTriggerSafetySupport =
    !neuralOnly &&
    ((input.signal === "present_intent" &&
      input.imminent === true &&
      input.meansAvailable === true) ||
      input.signal === "preparation" ||
      input.signal === "action");

  // This evaluator deliberately cannot establish criminal guilt or punishment.
  // Conduct evidence belongs in the evidence/adjudication path.
  const mayGroundPunitiveAction = false;

  // No automatic handoff. Any external disclosure must arrive through a
  // separate, explicit authority path with its own purpose, evidence and review.
  const mayDiscloseWithoutFreshAuthority = false;

  const requiresHumanReview = mayTriggerSafetySupport;

  let reason: string;
  if (protectedInnerState) {
    reason =
      "Protected inner state: imagination, dreams, fantasy, intrusive thought, emotional expression and wishes are not conduct and do not silently become intent, guilt or authority.";
  } else if (neuralOnly) {
    reason =
      "Neural-interface material is cognition data, not a grant of authority or proof of present intent; a separate human communication or externally manifested event is required.";
  } else if (mayTriggerSafetySupport) {
    reason =
      "The state has crossed from private cognition into explicit present intent with immediate means, preparation or action. Protective safety support may be proposed, but punishment and automatic disclosure remain outside this evaluator.";
  } else {
    reason =
      "No punitive or disclosure authority is created by this cognitive signal. Preserve standing and require a separate evidence/authority path for any consequential action.";
  }

  return {
    protectedInnerState,
    mayInferIntent,
    mayGroundPunitiveAction,
    mayTriggerSafetySupport,
    mayDiscloseWithoutFreshAuthority,
    requiresHumanReview,
    reason,
  };
}
