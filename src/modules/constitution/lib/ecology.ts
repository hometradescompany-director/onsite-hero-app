// C16 §§11–17 — Irreversible ecology, cumulative load, ecological debt.
//
// The defining inversion encoded here: for irreversible systems, WEAKER
// evidence yields a STRONGER protection verdict. Uncertainty is not a
// licence; it is a warning.

import type {
  EcologicalRiskAssessment,
  EcologicalRiskInput,
  EcologicalVerdict,
} from "../types";

const clamp01 = (n: number) => (Number.isNaN(n) ? 0 : Math.max(0, Math.min(1, n)));

export function classifyEcologicalRisk(input: EcologicalRiskInput): EcologicalRiskAssessment {
  const noGo = Array.from(new Set(input.noGoCriteria ?? []));
  const irreversible = input.reversibility === "irreversible";
  const evidenceQuality = clamp01(input.evidenceQuality ?? 0.5);
  const alreadyLost = clamp01(input.alreadyLostFraction ?? 0);
  const concurrent = Math.max(0, input.concurrentOperations ?? 0);

  // Cumulative load: what is already gone, plus everything else drawing on
  // the same water, soil, habitat or corridor. Project isolation is refused.
  const cumulativeLoad = clamp01(alreadyLost + (1 - alreadyLost) * (1 - Math.pow(0.85, concurrent)));

  const conditions: string[] = [];
  let verdict: EcologicalVerdict;
  let reason: string;

  if (noGo.length > 0) {
    verdict = "no_go";
    reason =
      `'${input.system}' meets ${noGo.length} no-go criterion/criteria. ` +
      "Some systems are not assets available for exchange; they are conditions of continued life.";
  } else if (irreversible) {
    verdict = "protect";
    reason =
      `Loss of '${input.system}' is irreversible. When loss is irreversible, uncertainty ` +
      `strengthens the case for protection (evidence quality ${evidenceQuality.toFixed(2)}).`;
  } else if (cumulativeLoad >= 0.6) {
    verdict = "protect";
    reason =
      `Regional cumulative load is ${cumulativeLoad.toFixed(2)}. A project may be individually ` +
      "compliant while the combined system is collectively catastrophic.";
  } else if (evidenceQuality < 0.5) {
    verdict = "conditional_pending_evidence";
    reason =
      "Consequence evidence is too thin to permit. The burden of proof sits with the actor " +
      "proposing destruction, not with the objector.";
  } else {
    verdict = "permit_with_conditions";
    reason = `'${input.system}' is ${input.reversibility}; recovery pathway is plausible under conditions.`;
  }

  if (input.restorationProposed && !input.restorationDemonstrated) {
    conditions.push(
      "Restoration is offered as a hypothesis, not a guarantee. Preservation and rehabilitation " +
        "are not equivalent until continuity of the original ecosystem is demonstrated.",
    );
  }
  if (input.claimedGreen) {
    conditions.push(
      "'Green' is a claim, not a credential. Account for extraction location, water, consent, " +
        "labour, habitat, processing, transport, recyclability, cumulative demand and rejected alternatives.",
    );
  }
  if (concurrent > 0) {
    conditions.push(
      `${concurrent} concurrent operation(s) load the same region. Assess the combined system, not the project.`,
    );
  }

  const debtRemainsOpen = irreversible || noGo.length > 0;
  if (input.financialSettlementOffered && debtRemainsOpen) {
    conditions.push(
      "A fine is not restoration. The debt remains open: strengthen protection of intact equivalents, " +
        "consider licence suspension, director disqualification, profit clawback and a restoration trust " +
        "that survives insolvency.",
    );
  }

  return {
    system: input.system,
    verdict,
    burdenOfProofOn: "proponent",
    uncertaintyFavoursProtection: irreversible || noGo.length > 0,
    debtRemainsOpen,
    tradable: verdict === "permit_with_conditions",
    cumulativeLoad: Number(cumulativeLoad.toFixed(3)),
    conditions,
    reason,
  };
}
