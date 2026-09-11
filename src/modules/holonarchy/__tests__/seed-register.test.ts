import { describe, expect, it } from "vitest";

import { DEFERRED_SEEDS } from "../rehearsal/hard-stops";
import {
  SEED_REGISTER,
  coverageSummary,
  divergentSeeds,
  seedByAlias,
  seedById,
  seedCoverage,
  SEED_PROMOTION_RECEIPTS,
  promotionForSeed,
  GUARD_SOURCE,
  deferralEvidence,
  unevidencedDeferrals,
  circularEvidenceSeeds,
  requiresSeedGuard,
} from "../seeds";

describe("deferred seed register — provenance", () => {
  it("gives every seed a stable id, a name and at least one source record", () => {
    for (const seed of SEED_REGISTER) {
      expect(seed.id.startsWith("seed.")).toBe(true);
      expect(seed.name.length).toBeGreaterThan(0);
      for (const e of seed.sourceRecords) expect(e.source.length).toBeGreaterThan(0);
      // A seed with no independent record must say so rather than borrow the
      // guard's word for it.
      if (seed.sourceRecords.length === 0) {
        expect(deferralEvidence(seed), seed.id).toBe("unresolved_but_guarded");
      }
    }
  });

  it("keeps ids and aliases unique across the register", () => {
    const ids = SEED_REGISTER.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const aliases = SEED_REGISTER.flatMap((s) => s.aliases);
    expect(new Set(aliases).size).toBe(aliases.length);
  });

  it("resolves seeds by id and by alias, including guard literals", () => {
    expect(seedById("seed.diamond-runtime-expansion")?.name).toContain("Diamond");
    expect(seedByAlias("threshold-guardian")?.id).toBe("seed.threshold-guardian");
    expect(seedById("seed.nonexistent")).toBeUndefined();
  });
});

describe("deferred seed register — no inferred promotion", () => {
  it("never records a successor or transition receipt as known without evidence", () => {
    for (const seed of SEED_REGISTER) {
      if (seed.successor.kind === "known") {
        expect(seed.successor.provenance.source.length).toBeGreaterThan(0);
      }
      if (seed.transitionReceipt.kind === "known") {
        expect(seed.transitionReceipt.provenance.source.length).toBeGreaterThan(0);
      }
    }
  });

  it("only promotes standing where a human transition receipt exists", () => {
    for (const seed of SEED_REGISTER) {
      if (!requiresSeedGuard(seed)) {
        expect(seed.transitionReceipt.kind).toBe("known");
        const receipt = SEED_PROMOTION_RECEIPTS.find((r) => r.seedId === seed.id);
        expect(receipt).toBeDefined();
        expect(receipt!.decisionActor.length).toBeGreaterThan(0);
      }
      if (seed.observedImplementation.kind === "known" && seed.transitionReceipt.kind !== "known") {
        expect(requiresSeedGuard(seed)).toBe(true);
      }
    }
  });

  it("records the HUD as promoted and Diamond's bounded interface under its own identity", () => {
    const hud = seedById("seed.wearable-hud")!;
    expect(hud.alignment).toBe("aligned_implemented");
    expect(promotionForSeed("seed.wearable-hud")?.decisionActor).toBe("Jarrod Cobb");

    const iface = seedById("seed.diamond-bounded-interface")!;
    expect(iface.standing).toBe("established");
    expect(iface.alignment).toBe("aligned_implemented");
    expect(promotionForSeed("seed.diamond-bounded-interface")?.corrects).toBe(
      "PROM-DIAMOND-2026-09-08",
    );
    expect(divergentSeeds()).toHaveLength(0);
  });

  it("keeps Diamond runtime expansion deferred with no runtime and no transition receipt", () => {
    const seed = seedById("seed.diamond-runtime-expansion")!;
    expect(seed.standing).toBe("deferred");
    expect(seed.runtimeCeiling).toBe("no_runtime");
    expect(seed.transitionReceipt.kind).not.toBe("known");
    expect(seed.observedImplementation.kind).not.toBe("known");
  });

  it("preserves the historical 2026-09-08 Diamond receipt unedited", () => {
    const historical = SEED_PROMOTION_RECEIPTS.find((r) => r.id === "PROM-DIAMOND-2026-09-08");
    expect(historical).toBeDefined();
    expect(historical!.seedId).toBe("seed.diamond-runtime-expansion");
    expect(historical!.decidedAt).toBe("2026-09-08");
  });


  it("keeps the AR glasses embodiment deferred with no runtime", () => {
    const ar = seedById("seed.wearable-hud-ar")!;
    expect(ar.standing).toBe("deferred");
    expect(ar.runtimeCeiling).toBe("no_runtime");
    expect(ar.observedImplementation.kind).toBe("unknown");
    expect(promotionForSeed("seed.wearable-hud-ar")).toBeUndefined();
  });

  it("withholds AR, autonomy and capture in the HUD promotion receipt", () => {
    const withheld = promotionForSeed("seed.wearable-hud")!.withheld.join(" ").toLowerCase();
    expect(withheld).toContain("ar");
    expect(withheld).toContain("recognition");
    expect(withheld).toContain("autonomous");
  });

  it("uses a typed absence for every missing value", () => {
    for (const seed of SEED_REGISTER) {
      for (const field of [
        seed.observedImplementation,
        seed.predecessor,
        seed.successor,
        seed.transitionReceipt,
      ]) {
        if (field.kind === "unknown") expect(field.absence.length).toBeGreaterThan(0);
      }
    }
  });

  it("does not claim 'never-existed' where code was observed", () => {
    for (const seed of SEED_REGISTER) {
      if (seed.alignment === "divergent") {
        expect(seed.observedImplementation.kind).toBe("known");
      }
    }
  });
});

describe("deferred seed register — coverage report only", () => {
  it("reports every guard literal that the register does not claim", () => {
    const findings = seedCoverage(new Set(["threshold-guardian", "invented-seed"]));
    const codes = findings.filter((f) => f.seedOrLiteral === "invented-seed");
    expect(codes).toHaveLength(1);
    expect(codes[0]!.code).toBe("GUARD_LITERAL_NOT_IN_REGISTER");
  });

  it("does not report non-deferred seeds as unguarded", () => {
    const findings = seedCoverage();
    expect(
      findings.filter(
        (f) => f.seedOrLiteral === "seed.wearable-hud" || f.seedOrLiteral === "seed.diamond-bounded-interface",
      ),
    ).toHaveLength(0);
  });

  it("reports no divergence without a receipt once promotions are recorded", () => {
    const findings = seedCoverage().filter((f) => f.code === "DIVERGENCE_WITHOUT_RECEIPT");
    expect(findings).toHaveLength(0);
  });

  it("keeps the live hard-stop guard derived from presently deferred records", () => {
    seedCoverage();
    coverageSummary();
    const derived = SEED_REGISTER.filter(requiresSeedGuard).flatMap((s) => s.aliases);
    expect([...DEFERRED_SEEDS].sort()).toEqual([...new Set(derived)].sort());
    for (const literal of ["diamond-runtime-expansion", "ethical-review-panel", "threshold-guardian", "traffic-hub-control"]) {
      expect(DEFERRED_SEEDS.has(literal)).toBe(true);
    }
    expect(DEFERRED_SEEDS.has("diamond")).toBe(false);
  });

  it("summarises without failing the build", () => {
    const summary = coverageSummary();
    expect(summary.register).toBe(SEED_REGISTER.length);
    expect(summary.guarded).toBe(DEFERRED_SEEDS.size);
    expect(summary.findings).toBeGreaterThanOrEqual(0);
  });
});

describe("deferred-seed evidence cannot be circular", () => {
  it("lets no seed cite the derived guard as its own evidence", () => {
    expect(circularEvidenceSeeds().map((s) => s.id)).toEqual([]);
    for (const seed of SEED_REGISTER) {
      for (const e of seed.sourceRecords) expect(e.source.startsWith(GUARD_SOURCE)).toBe(false);
    }
  });

  it("marks standing without independent evidence unresolved_but_guarded, and still guards it", () => {
    for (const seed of unevidencedDeferrals()) {
      expect(seed.standing).toBe("unresolved_but_guarded");
      expect(seed.sourceRecords).toHaveLength(0);
      expect(seed.aliases.some((a) => DEFERRED_SEEDS.has(a)), seed.id).toBe(true);
    }
  });

  it("keeps Ethical Review Panel and Traffic blocked without claiming deferred doctrine", () => {
    for (const id of ["seed.ethical-review-panel", "seed.traffic-hub-control"]) {
      const seed = seedById(id)!;
      expect(seed.standing).toBe("unresolved_but_guarded");
      expect(deferralEvidence(seed)).toBe("unresolved_but_guarded");
      expect(seed.sourceRecords).toHaveLength(0);
      expect(seed.aliases.every((alias) => DEFERRED_SEEDS.has(alias)), id).toBe(true);
      expect(seed.runtimeCeiling === "no_runtime" || seed.runtimeCeiling === "read_only_projection").toBe(true);
    }
  });

  it("guards every deferred or unresolved seed and no promoted or established seed", () => {
    for (const seed of SEED_REGISTER) {
      const guarded = seed.aliases.some((alias) => DEFERRED_SEEDS.has(alias));
      if (seed.standing === "deferred" || seed.standing === "unresolved_but_guarded") {
        expect(guarded, seed.id).toBe(true);
      }
      if (seed.standing === "established") expect(guarded, seed.id).toBe(false);
    }
  });

  it("classifies Diamond's deferred successor as independently evidenced", () => {
    const seed = seedById("seed.diamond-runtime-expansion")!;
    expect(deferralEvidence(seed)).toBe("independent");
    expect(DEFERRED_SEEDS.has("diamond-runtime-expansion")).toBe(true);
    expect(DEFERRED_SEEDS.has("diamond")).toBe(false);
  });

  it("reports not_applicable for a seed that is not deferred", () => {
    expect(deferralEvidence(seedById("seed.diamond-bounded-interface")!)).toBe("not_applicable");
  });
});
