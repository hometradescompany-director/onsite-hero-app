// RC-DIAMOND-002 — runtime expansion readiness receipt regression coverage.
//
// These tests exist to make it hard to accidentally turn a readiness record
// into an authorisation.
import { describe, expect, it } from "vitest";

import {
  DIAMOND_EXPANSION_CLAIM_ID,
  DIAMOND_EXPANSION_RECEIPT_ID,
  DIAMOND_EXPANSION_SEED_ID,
  buildDiamondExpansionReceipt,
  diamondExpansionReadiness,
} from "../lib/expansion-receipt";
import { seedById } from "@/modules/holonarchy/seeds/register";
import { DEFERRED_SEEDS, evaluateHardStops } from "@/modules/holonarchy/rehearsal/hard-stops";
import { LEDGER } from "@/modules/holonarchy/ledger";
import { declared, type MigrationItem } from "@/modules/holonarchy/types";
import { ev } from "@/modules/holonarchy/subjects";

const receipt = buildDiamondExpansionReceipt();

describe("RC-DIAMOND-002 identity", () => {
  it("reports on the deferred successor seed, not the bounded interface", () => {
    expect(receipt.claimId).toBe(DIAMOND_EXPANSION_CLAIM_ID);
    expect(receipt.receiptId).toBe(DIAMOND_EXPANSION_RECEIPT_ID);
    expect(receipt.seedId).toBe(DIAMOND_EXPANSION_SEED_ID);
    expect(receipt.predecessorSeedId).toBe("seed.diamond-bounded-interface");
  });

  it("derives standing and ceiling from the seed register rather than restating them", () => {
    const seed = seedById(DIAMOND_EXPANSION_SEED_ID)!;
    expect(receipt.seedStanding).toBe(seed.standing);
    expect(receipt.seedStanding).toBe("deferred");
    expect(receipt.runtimeCeiling).toBe("no_runtime");
  });
});

describe("no authority is granted", () => {
  it("leaves runtime authority unchanged in both directions", () => {
    expect(receipt.authorityBefore).toBe("no_runtime");
    expect(receipt.authorityAfter).toBe("no_runtime");
    expect(receipt.outcome).toBe("readiness_recorded_expansion_withheld");
  });

  it("observes no authorising human receipt for runtime expansion", () => {
    expect(receipt.authorisingReceipts).toEqual([]);
    expect(receipt.promotionRequirements.length).toBeGreaterThan(0);
  });

  it("stays guarded by the derived deferred-seed hard stop", () => {
    expect(receipt.guarded).toBe(true);
    expect(DEFERRED_SEEDS.has("diamond-runtime-expansion")).toBe(true);
  });

  it("still withholds a migration touching runtime expansion", () => {
    const item: MigrationItem = {
      id: "mi.diamond-expansion",
      classification: "RECONCILE",
      subjects: ["diamond-runtime-expansion"],
      whatChanges: "Would activate runtime expansion.",
      why: "Test.",
      evidence: [ev("e.exp", "src/modules/diamond/lib/expansion-receipt.ts", "Readiness only.")],
      architecturalLayerAffected: "implementation",
      truthOwnerBefore: declared("atlas", { source: "test", confidence: "observed" }),
      truthOwnerAfter: declared("atlas", { source: "test", confidence: "observed" }),
      backwardsCompatibility: "n/a",
      dependencies: [],
      runtimeRisk: "none",
      rollbackStrategy: "Revert.",
      unresolvedQuestions: [],
      implementationAuthority: "inspection_only",
    };
    expect(evaluateHardStops(item).map((f) => f.code)).toContain("DEFERRED_SEED_WOULD_ACTIVATE");
  });
});

describe("capability rows", () => {
  it("covers the four deferred expansion capabilities and nothing more", () => {
    expect(receipt.capabilities.map((c) => c.id).sort()).toEqual([
      "exp.authenticated-testing",
      "exp.autonomous-scheduling",
      "exp.third-party-targets",
      "exp.tiers-above-ceiling",
    ]);
  });

  it("never marks an expansion capability as implemented or available", () => {
    for (const c of receipt.capabilities) {
      expect(["deferred", "refused_categorically"]).toContain(c.state);
    }
  });

  it("keeps third-party targets and tiers above the ceiling categorically refused", () => {
    const byId = Object.fromEntries(receipt.capabilities.map((c) => [c.id, c]));
    expect(byId["exp.third-party-targets"]!.state).toBe("refused_categorically");
    expect(byId["exp.tiers-above-ceiling"]!.state).toBe("refused_categorically");
  });

  it("states an early-build consequence and at least one unsatisfied gate per capability", () => {
    for (const c of receipt.capabilities) {
      expect(c.consequenceIfBuiltEarly.length).toBeGreaterThan(20);
      expect(c.gates.some((g) => g.state === "unsatisfied")).toBe(true);
      expect(c.inheritedFoundation.length).toBeGreaterThan(0);
    }
  });

  it("requires a human promotion receipt for every deferred (non-refused) capability", () => {
    for (const c of receipt.capabilities.filter((c) => c.state === "deferred")) {
      const promo = c.gates.find((g) => g.id === "gate.promotion");
      expect(promo, c.id).toBeDefined();
      expect(promo!.state).toBe("unsatisfied");
    }
  });
});

describe("readiness measurement", () => {
  it("measures distance, never permission", () => {
    const readiness = diamondExpansionReadiness(receipt);
    expect(readiness.total).toBe(receipt.capabilities.flatMap((c) => c.gates).length);
    expect(readiness.satisfied).toBeLessThan(readiness.total);
    expect(readiness.capabilitiesReady).toBe(0);
    expect(readiness.percent).toBeGreaterThanOrEqual(0);
    expect(readiness.percent).toBeLessThan(100);
  });
});

describe("ledger registration", () => {
  it("is registered as a reconciliation claim with inspection-only authority", () => {
    const claim = LEDGER.find((c) => c.id === DIAMOND_EXPANSION_CLAIM_ID);
    expect(claim).toBeDefined();
    expect(claim!.implementationAuthority).toBe("inspection_only");
    expect(claim!.subjects).toContain("diamond-runtime-expansion");
    expect(claim!.subjects).not.toContain("diamond");
  });
});
