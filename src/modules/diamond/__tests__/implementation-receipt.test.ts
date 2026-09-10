// RC-DIAMOND-001 receipt — derivation regressions.
import { describe, expect, it } from "vitest";

import {
  DIAMOND_CLAIM_ID,
  DIAMOND_RECEIPT_ID,
  buildDiamondImplementationReceipt,
  diamondReceiptProgress,
} from "../lib/implementation-receipt";
import { MAX_PERMITTED_TIER } from "../types";
import { seedById } from "@/modules/holonarchy/seeds/register";

describe("diamond implementation receipt", () => {
  const receipt = buildDiamondImplementationReceipt();

  it("identifies itself and the seed it reports on", () => {
    expect(receipt.receiptId).toBe(DIAMOND_RECEIPT_ID);
    expect(receipt.claimId).toBe(DIAMOND_CLAIM_ID);
    expect(receipt.seedId).toBe("seed.diamond-bounded-interface");
    expect(receipt.deferredSuccessorId).toBe("seed.diamond-runtime-expansion");
  });

  it("derives standing from the seed register rather than restating it", () => {
    expect(receipt.seedStanding).toBe(seedById("seed.diamond-bounded-interface")!.standing);
    expect(receipt.deferredSuccessorStanding).toBe("deferred");
  });

  it("records the bounded scope as established with full coverage", () => {
    expect(receipt.outcome).toBe("bounded_implementation_established");
    const progress = diamondReceiptProgress(receipt);
    expect(progress.boundedTotal).toBeGreaterThan(0);
    expect(progress.implemented).toBe(progress.boundedTotal);
    expect(progress.percent).toBe(100);
    expect(progress.withheld).toBeGreaterThan(0);
  });

  it("never counts a withheld capability as implemented", () => {
    const withheld = receipt.capabilities.filter((c) => c.state === "withheld").map((c) => c.id);
    expect(withheld).toEqual(
      expect.arrayContaining(["cap.authenticated-testing", "cap.third-party-targets", "cap.autonomous-scheduling"]),
    );
    for (const id of withheld) {
      expect(receipt.capabilities.find((c) => c.id === id)!.state).not.toBe("implemented");
    }
  });

  it("carries repository evidence on every capability row", () => {
    for (const row of receipt.capabilities) {
      expect(row.evidence.length).toBeGreaterThan(0);
      for (const path of row.evidence) expect(path.startsWith("src/")).toBe(true);
    }
  });

  it("keeps the consequence ceiling and names the tiers above it as unreachable", () => {
    expect(receipt.consequenceCeiling).toBe(MAX_PERMITTED_TIER);
    expect(receipt.tiersAboveCeiling).toEqual(["active_exploit", "destructive"]);
    expect(receipt.withheld.join(" ")).toContain(MAX_PERMITTED_TIER);
  });

  it("grants no authority beyond the bounded defensive scope", () => {
    expect(receipt.authorityAfter).toBe(receipt.authorityBefore);
    expect(receipt.authorityAfter).toBe("bounded_defensive_implementation");
  });

  it("preserves the human decisions in chronological order", () => {
    const dates = receipt.governingReceipts.map((r) => r.decidedAt);
    expect(dates.length).toBeGreaterThan(0);
    expect([...dates].sort()).toEqual(dates);
    expect(receipt.governingReceipts.map((r) => r.id)).toContain("PROM-DIAMOND-IFACE-2026-09-09");
  });

  it("keeps absences typed", () => {
    expect(receipt.typedAbsences.length).toBeGreaterThan(0);
    for (const a of receipt.typedAbsences) {
      expect(["not-yet-declared", "status-unknown", "deliberately-withheld"]).toContain(a.kind);
      expect(a.note.length).toBeGreaterThan(10);
    }
  });

  it("lists the receipt lens among Diamond's surfaces", () => {
    expect(receipt.surfaces.some((s) => s.startsWith("/more/diamond/receipt"))).toBe(true);
  });
});
