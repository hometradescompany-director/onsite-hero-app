import type {
  CommercialGradientAssessment,
  CommercialGradientInput,
  CommercialTier,
  PriceBasis,
} from "../types";

export const COMMERCIAL_TIERS: readonly CommercialTier[] = [
  "entry",
  "professional",
  "premium",
];

export const PRICE_BASES: readonly PriceBasis[] = [
  "input_cost",
  "scarcity",
  "capability",
  "reliability",
  "craft",
  "customisation",
  "convenience",
  "support",
  "risk",
  "capacity",
  "margin",
  "mixed",
];

/**
 * C20 Economic Gradient Stewardship.
 *
 * Pure constitutional evaluation only. This function does not set prices,
 * purchase anything, mutate a contract, allocate resources, or grant authority.
 */
export function assessCommercialGradient(
  input: CommercialGradientInput,
): CommercialGradientAssessment {
  const violations: string[] = [];

  if (!input.entryFunctional) {
    violations.push(
      "Entry must remain dignified, functional and sufficient for its declared core purpose.",
    );
  }

  if (input.lowerTierDeliberatelyDegraded) {
    violations.push(
      "A higher tier may not be made valuable by deliberately degrading the lower tier.",
    );
  }

  if (input.upgradeRequiredToRestoreDeclaredCoreFunction) {
    violations.push(
      "Normal declared core function may not be withheld merely to sell its restoration as an upgrade.",
    );
  }

  if (input.tier !== "entry" && !input.distinctAddedValue) {
    violations.push(
      "Professional and premium tiers must add distinct value rather than only a higher price or label.",
    );
  }

  if (!input.priceBasisRecorded || !input.priceBases?.length) {
    violations.push(
      "The price/value basis must remain internally legible; margin is allowed but cannot hide behind an unknown basis.",
    );
  }

  if (input.indexationClaimed) {
    if (!input.indexationBenchmark?.trim()) {
      violations.push(
        "An indexation or inflation claim requires a declared benchmark.",
      );
    }
    if (!input.indexationPeriod?.trim()) {
      violations.push(
        "An indexation or inflation claim requires a declared measurement period.",
      );
    }
  }

  if (input.paidStatusGrantsAuthority) {
    violations.push(
      "Price paid, commercial tier and billing status cannot substitute for an authority decision.",
    );
  }

  if (input.materialExternalityHidden) {
    violations.push(
      "A commercial tier cannot be aligned while material externalities are knowingly hidden.",
    );
  }

  if (input.exitMadeArtificiallyCoercive) {
    violations.push(
      "Exit may carry real disclosed costs but may not be made artificially catastrophic solely to trap a participant.",
    );
  }

  const aligned = violations.length === 0;

  return {
    tier: input.tier,
    aligned,
    preservesFloor:
      input.entryFunctional &&
      !input.lowerTierDeliberatelyDegraded &&
      !input.upgradeRequiredToRestoreDeclaredCoreFunction,
    preservesLadder:
      input.tier === "entry" || Boolean(input.distinctAddedValue),
    permitsSky: true,
    priceMagnitudeCapped: false,
    paidStatusCreatesAuthority: false,
    requiresHumanReview: !aligned,
    violations,
    reason: aligned
      ? "Commercial gradient preserves a functional floor, real added value, inspectable price basis, voluntary exit and separate authority."
      : "Commercial gradient conflicts with C20 and requires human review before Atlas may describe it as aligned.",
  };
}
