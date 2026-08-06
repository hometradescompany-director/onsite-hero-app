// Museum principle — continuity precedes use.
//
// Before asking "what may I do with this?", Atlas must answer
// "what role does this already hold within continuity?".

import type { ArtifactStewardshipAssessment, ArtifactStewardshipInput } from "../types";

const CONSUMPTIVE = new Set(["use", "consume", "restore"]);

export function assessArtifactStewardship(
  input: ArtifactStewardshipInput,
): ArtifactStewardshipAssessment {
  const continuityQuestionAnswered = Boolean(input.existingRole?.trim());

  if (!continuityQuestionAnswered) {
    return {
      artifact: input.artifact,
      continuityQuestionAnswered: false,
      permitted: false,
      recommendedAction: "investigate",
      useIsNotStewardship: true,
      reason:
        "The continuity question is unanswered. No action question may be considered yet; " +
        "investigate the role the object already holds.",
    };
  }

  const scarce = (input.remainingExamples ?? Number.POSITIVE_INFINITY) <= 3;
  const consumptive = CONSUMPTIVE.has(input.proposedAction);

  if ((input.continuityIrreversible || scarce) && consumptive) {
    return {
      artifact: input.artifact,
      continuityQuestionAnswered: true,
      permitted: false,
      recommendedAction: "preserve",
      useIsNotStewardship: true,
      reason:
        "The proposed action would consume irreversible or scarce continuity. " +
        "Preservation is the correct action; use is not automatically stewardship.",
    };
  }

  return {
    artifact: input.artifact,
    continuityQuestionAnswered: true,
    permitted: true,
    recommendedAction: input.proposedAction,
    useIsNotStewardship: true,
    reason:
      `Role within continuity is recorded ("${input.existingRole}") and the action does not ` +
      "foreclose it. Proceed, and record the action as an event in the object's timeline.",
  };
}
