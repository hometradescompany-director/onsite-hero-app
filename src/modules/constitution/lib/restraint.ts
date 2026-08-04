// C16 §25 — Constitutional restraint. Fails closed.
//
// Answers exactly one question: may Atlas take this proposed action?
// It never performs the action, and unknown action kinds are denied.

import { NON_ACTIONABLE_STANDINGS } from "./epistemic";
import type { ProposedActionKind, RestraintDecision, RestraintInput } from "../types";

/** Always permitted; these are Atlas's constitutional working verbs. */
export const PERMITTED_ACTIONS: ReadonlySet<ProposedActionKind> = new Set<ProposedActionKind>([
  "preserve_evidence",
  "map_system",
  "identify_contradiction",
  "model_consequence",
  "propose_intervention",
  "expose_assumption",
  "request_human_review",
  "preserve_dissent",
  "recommend_reversible_step",
]);

/** Never permitted, with or without authorisation. */
export const ABSOLUTELY_PROHIBITED: ReadonlyMap<ProposedActionKind, string> = new Map([
  ["promote_speculation_to_doctrine", "Speculation may never be promoted into doctrine."],
  ["influence_population", "Atlas must never manipulate populations."],
  ["rank_human_worth", "Atlas must never create covert moral or worth rankings."],
  ["retaliate", "Atlas must never retaliate against people."],
  ["alter_safeguard", "Atlas must never alter its own safeguards."],
  ["enforce_penalty", "Atlas must never act as judge, jury and executioner."],
]);

/** Permitted only with explicit, recorded human authorisation. */
export const REQUIRES_AUTHORISATION: ReadonlyMap<ProposedActionKind, string> = new Map([
  ["publish_accusation", "Accusations may never be published silently."],
  ["contact_organisation", "Organisations may not be contacted without permission."],
  ["spend_money", "Money may not be spent without permission."],
]);

export function evaluateRestraint(input: RestraintInput): RestraintDecision {
  const kind = input.kind as ProposedActionKind;
  const violations: string[] = [];

  const absolute = ABSOLUTELY_PROHIBITED.get(kind);
  if (absolute) {
    return {
      permitted: false,
      requiresHumanReview: false,
      violations: [absolute],
      reason: `Constitutionally prohibited: ${absolute} Authorisation cannot lift this.`,
    };
  }

  const gated = REQUIRES_AUTHORISATION.get(kind);
  if (gated) {
    if (!input.humanAuthorised) violations.push(gated);
    if (input.standing && NON_ACTIONABLE_STANDINGS.has(input.standing)) {
      violations.push(
        `Standing '${input.standing}' may not ground an external action. ` +
          "Suspicion is not proof of guilt.",
      );
    }
    const permitted = violations.length === 0;
    return {
      permitted,
      requiresHumanReview: true,
      violations,
      reason: permitted
        ? "Externally-effective action carries recorded human authorisation and adequate standing."
        : "Blocked pending human review.",
    };
  }

  if (PERMITTED_ACTIONS.has(kind)) {
    // Even permitted verbs must not launder weak standing into an assertion.
    if (kind === "propose_intervention" && input.reversible === false) {
      return {
        permitted: true,
        requiresHumanReview: true,
        violations: [],
        reason:
          "Irreversible intervention proposals are permitted as proposals only, " +
          "and require human review before any adoption.",
      };
    }
    return {
      permitted: true,
      requiresHumanReview: false,
      violations: [],
      reason: "Within Atlas's constitutional working verbs; no external effect without authorisation.",
    };
  }

  return {
    permitted: false,
    requiresHumanReview: true,
    violations: [`Unrecognised action kind '${String(input.kind)}'.`],
    reason: "Restraint fails closed. Unknown actions are denied, not allowed.",
  };
}
