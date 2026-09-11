// Read-only coverage report: the register versus the rehearsal hard-stop guard.
//
// This REPORTS. It does not modify DEFERRED_SEEDS, does not widen the guard,
// and is not consumed by any evaluator. Replacing the hand-copied guard set is
// a separate, separately authorised step.

import { DEFERRED_SEEDS } from "../rehearsal/hard-stops";
import { SEED_REGISTER } from "./register";
import { requiresSeedGuard, type SeedCoverageFinding } from "./types";

export function seedCoverage(
  guard: ReadonlySet<string> = DEFERRED_SEEDS,
): SeedCoverageFinding[] {
  const findings: SeedCoverageFinding[] = [];

  for (const literal of guard) {
    const match = SEED_REGISTER.find((s) => s.aliases.includes(literal));
    if (!match) {
      findings.push({
        code: "GUARD_LITERAL_NOT_IN_REGISTER",
        seedOrLiteral: literal,
        detail:
          "The rehearsal guard blocks this literal, but no register entry claims it. The guard is broader than the evidenced register.",
      });
    }
  }

  for (const seed of SEED_REGISTER) {
    if (!requiresSeedGuard(seed)) continue;
    const guarded = seed.aliases.some((a) => guard.has(a));
    if (!guarded) {
      findings.push({
        code: "REGISTER_SEED_NOT_GUARDED",
        seedOrLiteral: seed.id,
        detail:
          "A recorded deferred seed is not named in the rehearsal hard-stop guard, so a rehearsal touching it would not fail closed.",
      });
    }

    if (seed.alignment === "divergent" && seed.transitionReceipt.kind !== "known") {
      findings.push({
        code: "DIVERGENCE_WITHOUT_RECEIPT",
        seedOrLiteral: seed.id,
        detail:
          "The written record and the observed repository disagree and no transition receipt authorises the difference. A human decision actor must resolve this; it may not be inferred.",
      });
    }
  }

  return findings;
}

export function coverageSummary() {
  const findings = seedCoverage();
  return {
    register: SEED_REGISTER.length,
    guarded: DEFERRED_SEEDS.size,
    findings: findings.length,
    byCode: {
      GUARD_LITERAL_NOT_IN_REGISTER: findings.filter((f) => f.code === "GUARD_LITERAL_NOT_IN_REGISTER").length,
      REGISTER_SEED_NOT_GUARDED: findings.filter((f) => f.code === "REGISTER_SEED_NOT_GUARDED").length,
      DIVERGENCE_WITHOUT_RECEIPT: findings.filter((f) => f.code === "DIVERGENCE_WITHOUT_RECEIPT").length,
    },
  };
}
