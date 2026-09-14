// C16 §§8–10 — Responsibility follows authority; duty to refuse requires
// material protection.
//
// Governance maxim: "The greater the power, the heavier the proof."
// Power does not purchase discretion from accountability; it purchases a
// larger obligation to it. "Proof" here means the burden of justification,
// auditability, traceability and evidence carried by consequential authority.
// It does not lower the evidentiary threshold for accusing an actor of
// wrongdoing and does not create a presumption of guilt.
//
// Domain-scoped and revisable by construction. There is deliberately no
// aggregate person score in this module, and no way to derive one: the
// output carries its domain and cannot be compared across domains.

import type {
  AccountabilityAssessment,
  AccountabilityInput,
  AccountabilityTier,
  RefusalProtection,
} from "../types";

const clamp01 = (n: number) => (Number.isNaN(n) ? 0 : Math.max(0, Math.min(1, n)));

export const REQUIRED_REFUSAL_PROTECTIONS: readonly RefusalProtection[] = [
  "independent_reporting_channel",
  "stop_work_review",
  "wage_protection",
  "legal_cost_protection",
  "dismissal_protection",
  "retaliation_criminal_liability",
  "site_risk_disclosure",
];

export function assessAccountability(input: AccountabilityInput): AccountabilityAssessment {
  const authority = clamp01(input.authority ?? 0);
  const knowledge = input.knew ? 1 : input.shouldHaveKnown ? 0.6 : 0;
  const foreseeability = input.harmForeseeable ? 1 : 0.2;

  // Deliberation: more time to decide means more responsibility for deciding.
  const hours = Math.max(0, input.decisionWindowHours ?? 0);
  const deliberation = clamp01(Math.log10(1 + hours) / 3); // ~1.0 at 1000h

  const warnings = clamp01((input.warningsReceived ?? 0) / 3);
  const concealment = input.concealed ? 1 : 0;
  const profit = input.profited ? 1 : 0;
  const control = input.couldMitigate ? 1 : 0;
  const direct = input.directAction ? 1 : 0;
  const duress = clamp01(input.retaliationRisk ?? 0);

  const raw =
    authority * 0.22 +
    knowledge * 0.18 +
    foreseeability * 0.1 +
    deliberation * 0.08 +
    warnings * 0.12 +
    concealment * 0.12 +
    profit * 0.06 +
    control * 0.07 +
    direct * 0.05;

  const protections = new Set(input.refusalProtections ?? []);
  const missingProtections = REQUIRED_REFUSAL_PROTECTIONS.filter((p) => !protections.has(p));
  const dutyToRefuseEnforceable = missingProtections.length === 0;

  // Duress reduces culpability — but only for actors without authority, and
  // never below a floor when the actor concealed or profited.
  const duressRelief = duress * (1 - authority) * (concealment || profit ? 0.2 : 0.6);
  // An unprotected worker cannot be held to a duty they were never resourced to meet.
  const protectionRelief = dutyToRefuseEnforceable ? 0 : (1 - authority) * 0.25;

  const culpability = clamp01(raw - duressRelief - protectionRelief);

  let tier: AccountabilityTier;
  if (knowledge === 0 && authority === 0 && direct === 0) tier = "none_assessed";
  else if (culpability >= 0.7) tier = "principal";
  else if (culpability >= 0.45) tier = "responsible_authority";
  else if (culpability >= 0.2) tier = "contributing_actor";
  else tier = "constrained_participant";

  const refusedDefences: string[] = [];
  if (authority > 0 && knowledge > 0) {
    refusedDefences.push("No authority without liability.");
    refusedDefences.push("No knowledge without duty.");
  }
  if (authority >= 0.5) {
    refusedDefences.push("No corporate structure may interrupt the chain of accountability.");
    refusedDefences.push("The greater the power, the heavier the proof.");
  }
  if (direct === 1) refusedDefences.push("Employment is not moral immunity.");

  const reason =
    tier === "none_assessed"
      ? `No knowledge, authority or direct action established in domain '${input.domain}'. Nothing to assess.`
      : `Accountability in domain '${input.domain}' scales with authority (${authority.toFixed(2)}), ` +
        `knowledge (${knowledge.toFixed(2)}), concealment and capacity to stop the harm. ` +
        `As authority rises, so does the burden of justification, auditability and evidence for consequential decisions.` +
        (dutyToRefuseEnforceable
          ? " Duty to refuse is enforceable: material protections are in place."
          : ` Duty to refuse is NOT enforceable — missing ${missingProtections.length} material protection(s); ` +
            "Atlas does not demand heroic refusal from an unprotected worker.");

  return {
    actor: input.actor,
    domain: input.domain,
    tier,
    culpability: Number(culpability.toFixed(3)),
    dutyToRefuseEnforceable,
    missingProtections,
    refusedDefences,
    factors: {
      authority,
      knowledge,
      foreseeability,
      deliberation: Number(deliberation.toFixed(3)),
      warnings,
      concealment,
      profit,
      control,
      direct,
      duress,
    },
    reason,
  };
}
