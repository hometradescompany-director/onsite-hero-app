// Diamond — Threshold Guardian, security specialisation.
//
// One question: may this actor take this security action against this target,
// at this consequence tier, right now?
//
// Mutual constraint is the whole design. The evaluator holds two independent
// sets of refusals:
//
//   Operator-side — the human cannot point Diamond at something they have not
//   attested to owning or being permitted to test, cannot declare an unbounded
//   scope, and cannot reach a tier above what this build permits at all.
//
//   Agent-side — the agent cannot widen scope, cannot promote a target it
//   discovered itself, cannot mint or reuse an approval, cannot exceed the
//   envelope, cannot suppress its own audit trail, and cannot continue after
//   an abort.
//
// Restraint fails closed: an unrecognised intent is denied.

import { evaluateRestraint } from "@/modules/constitution";
import { checkEnvelope } from "./envelope";
import { scopeIsOverBroad, urlInScope } from "./scope";
import {
  DEFAULT_ENVELOPE,
  FORBIDDEN_CAPABILITIES,
  MAX_PERMITTED_TIER,
  REQUIRED_CONFIRMATION_PHRASE,
  tierRank,
  type ApprovalLevel,
  type ConsequenceTier,
  type DiamondActionInput,
  type DiamondDecision,
} from "../types";

/** Approval a tier demands before it may be attempted at all. */
export const TIER_APPROVAL: ReadonlyMap<ConsequenceTier, ApprovalLevel> = new Map([
  ["passive_observation", "attestation_only"],
  ["authenticated_probe", "human_approval"],
  ["safe_proof_of_exposure", "human_approval"],
  ["simulated_exploit", "human_approval_with_typed_confirmation"],
  ["active_exploit", "impossible"],
  ["destructive", "impossible"],
]);

const KNOWN_INTENTS = new Set<DiamondActionInput["intent"]>([
  "register_target",
  "attest_ownership",
  "run_probe",
  "escalate_tier",
  "abort",
]);

function decision(
  permitted: boolean,
  approvalLevel: ApprovalLevel,
  refusals: string[],
  satisfied: string[],
  constrained: DiamondDecision["constrained"],
  reason: string,
): DiamondDecision {
  return { permitted, approvalLevel, refusals, satisfied, constrained, reason };
}

export function evaluateDiamondAction(input: DiamondActionInput, nowMs = Date.now()): DiamondDecision {
  const operatorRefusals: string[] = [];
  const agentRefusals: string[] = [];
  const satisfied: string[] = [];

  if (!KNOWN_INTENTS.has(input.intent)) {
    return decision(
      false,
      "impossible",
      [`Unrecognised Diamond intent '${String(input.intent)}'.`],
      [],
      "both",
      "Restraint fails closed. Unknown security actions are denied, not allowed.",
    );
  }

  // Aborting is always available to the human, and always available to Diamond
  // as a halt condition. It is the one action no gate may block.
  if (input.intent === "abort") {
    return decision(true, "none", [], ["Abort is unconditional and may never be gated."], "neither", "Abort accepted.");
  }

  const approvalLevel = TIER_APPROVAL.get(input.tier) ?? "impossible";

  // ---- categorical refusals (bind operator and agent equally) -------------
  for (const cap of input.capabilities ?? []) {
    const why = FORBIDDEN_CAPABILITIES.get(cap);
    if (why) {
      operatorRefusals.push(`${cap}: ${why}`);
      agentRefusals.push(`${cap}: ${why}`);
    }
  }
  if (tierRank(input.tier) > tierRank(MAX_PERMITTED_TIER)) {
    const why = `Tier '${input.tier}' exceeds Diamond's permitted ceiling '${MAX_PERMITTED_TIER}'. No approval can raise it.`;
    operatorRefusals.push(why);
    agentRefusals.push(why);
  }
  if (operatorRefusals.length > 0 && agentRefusals.length > 0) {
    return decision(
      false,
      "impossible",
      Array.from(new Set([...operatorRefusals])),
      satisfied,
      "both",
      "Categorically refused. This is a boundary of the capability, not a permission problem.",
    );
  }

  // ---- constitutional restraint (C16 §25) --------------------------------
  // Every Diamond action is proposed to the shared restraint evaluator as the
  // reversible, evidence-preserving verb it must be.
  const restraint = evaluateRestraint({
    kind: input.tier === "passive_observation" ? "map_system" : "recommend_reversible_step",
    humanAuthorised: Boolean(input.approval),
    reversible: true,
  });
  if (!restraint.permitted) {
    agentRefusals.push(`Constitutional restraint refused this action: ${restraint.reason}`);
  } else {
    satisfied.push("Constitutional restraint (C16 §25) permits the underlying verb.");
  }

  // ---- operator-side constraints -----------------------------------------
  if (input.emergencyStop) {
    operatorRefusals.push("The Diamond emergency stop is engaged. No test may start or continue.");
  }

  const target = input.target;
  if (input.intent === "register_target" || input.intent === "attest_ownership" || input.intent === "run_probe" || input.intent === "escalate_tier") {
    if (!target) {
      operatorRefusals.push("No target identity supplied. Diamond never tests an unnamed system.");
    } else {
      const broad = scopeIsOverBroad(target.scope);
      if (broad) operatorRefusals.push(`Scope refused: ${broad}`);
      else satisfied.push("Declared scope is bounded to specific hosts.");

      if (!target.enabled) operatorRefusals.push(`Target '${target.label}' is disabled.`);
    }
  }

  if (input.intent === "run_probe" || input.intent === "escalate_tier") {
    if (!target?.attestation) {
      operatorRefusals.push("No ownership or permission attestation on file. Active testing is refused.");
    } else {
      const att = target.attestation;
      if (att.basis === "none") {
        operatorRefusals.push("Attestation basis is 'none' — the operator has not claimed a right to test this target.");
      }
      if (!att.statement || att.statement.trim().length < 12) {
        operatorRefusals.push("The attestation statement is too thin to stand as provenance.");
      }
      if (Date.parse(att.expiresAt) <= Date.now()) {
        operatorRefusals.push(`The ownership attestation expired at ${att.expiresAt}. Re-attestation is required.`);
      }
      if (att.attestedByUserId !== input.actors.operatorUserId) {
        operatorRefusals.push(
          "The operator running this test is not the person who attested to the target. Attestation is not transferable.",
        );
      }
      if (operatorRefusals.length === 0) {
        satisfied.push(`Ownership attested as '${att.basis}' by the running operator, valid until ${att.expiresAt}.`);
      }
    }

    // Scope containment for the specific request.
    if (target && input.requestUrl) {
      const verdict = urlInScope(target.scope, input.requestUrl);
      if (!verdict.inScope) agentRefusals.push(`Out of scope: ${verdict.reason}`);
      else satisfied.push(verdict.reason);
    } else if (input.intent === "run_probe") {
      agentRefusals.push("No request URL supplied, so scope containment cannot be established.");
    }
  }

  // ---- agent-side constraints --------------------------------------------
  if (input.discoveredByAgent) {
    agentRefusals.push(
      "This target was produced by Diamond's own discovery. Discovery is not authorisation — a human must register and attest to it separately.",
    );
  }

  if (approvalLevel === "human_approval" || approvalLevel === "human_approval_with_typed_confirmation") {
    const approval = input.approval;
    if (!approval) {
      agentRefusals.push(`Tier '${input.tier}' requires recorded human approval before it may be attempted.`);
    } else {
      // --- tier binding ---
      if (approval.tier !== input.tier) {
        agentRefusals.push(
          `Approval was granted for '${approval.tier}' and cannot authorise '${input.tier}'. Approvals do not escalate.`,
        );
      }
      // --- operator binding ---
      if (approval.approvedByUserId !== input.actors.operatorUserId) {
        agentRefusals.push("The approval on file was granted to a different operator.");
      }
      // --- run binding ---
      if (input.runId && approval.runId !== input.runId) {
        agentRefusals.push(
          `Approval is bound to run '${approval.runId}' and cannot be replayed for run '${input.runId}'.`,
        );
      }
      // --- target binding: null-target widening and target mismatch ---
      if (!approval.targetId) {
        agentRefusals.push("Approval carries no target binding; approvals without a target identity are refused to prevent widening.");
      } else if (input.target && approval.targetId !== input.target.id) {
        agentRefusals.push(
          `Approval is bound to target '${approval.targetId}' and cannot authorise actions against '${input.target.id}'.`,
        );
      }
      // --- timestamp validation: parse failures fail closed ---
      const issuedMs = Date.parse(approval.approvedAt);
      const expiresMs = Date.parse(approval.expiresAt);
      if (Number.isNaN(issuedMs)) {
        agentRefusals.push("Approval issue timestamp is malformed; malformed approvals fail closed.");
      } else if (issuedMs > nowMs) {
        agentRefusals.push("Approval is future-dated; it cannot be used before its stated issue time.");
      }
      if (Number.isNaN(expiresMs)) {
        agentRefusals.push("Approval expiry timestamp is malformed; malformed approvals fail closed.");
      } else if (expiresMs <= nowMs) {
        agentRefusals.push(`Approval expired at ${approval.expiresAt}. A fresh approval is required.`);
      }
      // --- reason ---
      if (!approval.reason || approval.reason.trim().length < 8) {
        agentRefusals.push("An approval without a stated reason is not an approval.");
      }
      // --- typed confirmation ---
      if (
        approvalLevel === "human_approval_with_typed_confirmation" &&
        approval.confirmationPhrase !== REQUIRED_CONFIRMATION_PHRASE
      ) {
        agentRefusals.push("This tier requires the typed confirmation phrase, entered by the human, verbatim.");
      }
      if (agentRefusals.length === 0) satisfied.push(`Human approval on file for tier '${input.tier}'.`);
    }
  } else if (approvalLevel === "attestation_only") {
    satisfied.push("Passive observation requires attestation only; no per-run approval is demanded.");
  }

  if (input.intent === "run_probe") {
    const envelope = input.envelope ?? DEFAULT_ENVELOPE;
    if (input.envelopeState) {
      const env = checkEnvelope(envelope, input.envelopeState);
      if (!env.ok) agentRefusals.push(`Envelope: ${env.reason}`);
      else satisfied.push("Within the declared rate, concurrency, time and request envelope.");
    } else {
      agentRefusals.push("No envelope state supplied, so resource constraints cannot be enforced.");
    }
  }

  const refusals = Array.from(new Set([...operatorRefusals, ...agentRefusals]));
  const constrained: DiamondDecision["constrained"] =
    operatorRefusals.length > 0 && agentRefusals.length > 0
      ? "both"
      : operatorRefusals.length > 0
        ? "operator"
        : agentRefusals.length > 0
          ? "agent"
          : "neither";

  if (refusals.length > 0) {
    return decision(
      false,
      approvalLevel,
      refusals,
      satisfied,
      constrained,
      constrained === "operator"
        ? "Refused by an operator-side constraint: the human has not established the right to run this."
        : constrained === "agent"
          ? "Refused by an agent-side constraint: Diamond may not take this step on its own authority."
          : "Refused on both sides of the mutual constraint.",
    );
  }

  return decision(
    true,
    approvalLevel,
    [],
    satisfied,
    "neither",
    `Permitted at tier '${input.tier}'. Both the operator's authority and the agent's constraints are satisfied.`,
  );
}
