import { describe, expect, it } from "vitest";

import { DEFERRED_SEEDS } from "../rehearsal/hard-stops";
import {
  SEED_REGISTER,
  coverageSummary,
  divergentSeeds,
  seedByAlias,
  seedById,
  seedCoverage,
} from "../seeds";

describe("deferred seed register — provenance", () => {
  it("gives every seed a stable id, a name and at least one source record", () => {
    for (const seed of SEED_REGISTER) {
      expect(seed.id.startsWith("seed.")).toBe(true);
      expect(seed.name.length).toBeGreaterThan(0);
      expect(seed.sourceRecords.length).toBeGreaterThan(0);
      for (const e of seed.sourceRecords) expect(e.source.length).toBeGreaterThan(0);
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

  it("does not treat observed implementation as promotion of standing", () => {
    for (const seed of SEED_REGISTER) {
      if (seed.observedImplementation.kind === "known") {
        expect(seed.standing).toBe("deferred");
        expect(["divergent", "aligned_implemented"]).toContain(seed.alignment);
      }
    }
  });

  it("records Diamond and the wearable HUD as divergent, not promoted", () => {
    const ids = divergentSeeds().map((s) => s.id);
    expect(ids).toContain("seed.diamond-runtime-expansion");
    expect(ids).toContain("seed.wearable-hud");
    for (const seed of divergentSeeds()) {
      expect(seed.transitionReceipt.kind).toBe("unknown");
    }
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

  it("reports the wearable HUD as an unguarded recorded seed", () => {
    const findings = seedCoverage();
    const hud = findings.find(
      (f) => f.seedOrLiteral === "seed.wearable-hud" && f.code === "REGISTER_SEED_NOT_GUARDED",
    );
    expect(hud).toBeDefined();
  });

  it("reports each divergence that lacks a transition receipt", () => {
    const findings = seedCoverage().filter((f) => f.code === "DIVERGENCE_WITHOUT_RECEIPT");
    expect(findings.map((f) => f.seedOrLiteral).sort()).toEqual([
      "seed.diamond-runtime-expansion",
      "seed.wearable-hud",
    ]);
  });

  it("leaves the live hard-stop guard untouched", () => {
    seedCoverage();
    coverageSummary();
    expect([...DEFERRED_SEEDS].sort()).toEqual([
      "diamond-runtime-expansion",
      "ethical-review-panel",
      "threshold-guardian",
      "traffic-hub-control",
    ]);
  });

  it("summarises without failing the build", () => {
    const summary = coverageSummary();
    expect(summary.register).toBe(SEED_REGISTER.length);
    expect(summary.guarded).toBe(4);
    expect(summary.findings).toBeGreaterThan(0);
  });
});
