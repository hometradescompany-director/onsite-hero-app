// C16 §7 — LANTERN Plan Three: the Gifts.
//
// Peace is engineered by accumulating distributed civilian benefit, never by
// coercion, domination or covert control of actors.
// "Do not overpower the board. Change what every square rewards."

import type { LanternAssessment, LanternGift } from "../types";

const clamp01 = (n: number) => (Number.isNaN(n) ? 0 : Math.max(0, Math.min(1, n)));

interface Requirement {
  key: string;
  test: (g: LanternGift) => boolean;
  missing: string;
}

const REQUIREMENTS: Requirement[] = [
  {
    key: "distributed",
    test: (g) => g.beneficiaryGroups >= 2,
    missing: "No gift reaches two or more independent beneficiary groups — benefit is not distributed.",
  },
  {
    key: "compounding",
    test: (g) => g.compounding,
    missing: "No gift compounds with each peaceful day — nothing accumulates that violence would damage.",
  },
  {
    key: "reversible",
    test: (g) => g.reversible,
    missing: "No gift is reversible — steps cannot be taken back without punitive collapse.",
  },
  {
    key: "faceSaving",
    test: (g) => g.faceSaving,
    missing: "No face-saving exit — a side would have to kneel publicly.",
  },
  {
    key: "spoilerCost",
    test: (g) => g.spoilerCostOnAttacker,
    missing: "Renewed violence does not cost the attacker's own political support.",
  },
  {
    key: "verification",
    test: (g) => g.independentlyVerified,
    missing: "No independent verification channel — the package relies on a single authority.",
  },
];

export function evaluatePlanThree(gifts: LanternGift[]): LanternAssessment {
  if (gifts.length === 0) {
    return {
      peaceDividend: 0,
      planThreeSatisfied: false,
      missingProperties: REQUIREMENTS.map((r) => r.missing),
      coercive: false,
      reason: "No gifts proposed. Nothing accumulates, so nothing makes peace the rational choice.",
    };
  }

  const missingProperties = REQUIREMENTS.filter((r) => !gifts.some(r.test)).map((r) => r.missing);

  // A gift that is irreversible and non-compounding is leverage, not a gift:
  // it can only be withheld punitively.
  const coercive = gifts.some((g) => !g.reversible && !g.compounding);

  const perGift = gifts.map((g) => {
    const satisfied = REQUIREMENTS.filter((r) => r.test(g)).length / REQUIREMENTS.length;
    const reach = clamp01(g.beneficiaryGroups / 4);
    return satisfied * 0.7 + reach * 0.3;
  });
  const best = Math.max(...perGift);
  const breadth = clamp01(1 - Math.pow(0.7, gifts.length));
  const peaceDividend = clamp01(best * 0.6 + breadth * 0.4) * (coercive ? 0.5 : 1);

  const planThreeSatisfied = missingProperties.length === 0 && !coercive;

  return {
    peaceDividend: Number(peaceDividend.toFixed(3)),
    planThreeSatisfied,
    missingProperties,
    coercive,
    reason: planThreeSatisfied
      ? "Plan Three satisfied: distributed, compounding, reversible, face-saving benefit with " +
        "independent verification and spoiler cost carried by the attacker."
      : coercive
        ? "Package contains leverage rather than gifts: an irreversible, non-compounding benefit " +
          "can only be withheld punitively. Do not secretly control the actors."
        : `Plan Three incomplete: ${missingProperties.length} structural property/properties absent.`,
  };
}
