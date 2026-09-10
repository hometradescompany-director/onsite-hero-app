// Locks for the architecture-consolidation pass: receipt authority vs history,
// and one snapshot per rehearsal run.

import { describe, expect, it } from "vitest";

import { buildDiamondImplementationReceipt } from "@/modules/diamond/lib/implementation-receipt";

import { resolveContext } from "../rehearsal/context";
import { detectOrphans } from "../rehearsal/orphans";
import { SEED_PROMOTION_RECEIPTS } from "../seeds";

describe("Diamond receipt — preservation is not governance", () => {
  const receipt = buildDiamondImplementationReceipt();

  it("keeps corrected receipts out of the governing set", () => {
    const corrected = new Set(
      SEED_PROMOTION_RECEIPTS.map((r) => r.corrects).filter(Boolean) as string[],
    );
    expect(corrected.size).toBeGreaterThan(0);
    for (const g of receipt.governingReceipts) expect(corrected.has(g.id)).toBe(false);
  });

  it("preserves each corrected receipt as history, naming what corrected it", () => {
    expect(receipt.historicalReceipts.length).toBeGreaterThan(0);
    for (const h of receipt.historicalReceipts) {
      expect(h.correctedBy).not.toBe("unknown");
      expect(h.correctedBy).not.toBe(h.id);
    }
  });

  it("still reports on the bounded interface, never the deferred successor", () => {
    expect(receipt.seedId).toBe("seed.diamond-bounded-interface");
    expect(receipt.deferredSuccessorStanding).toBe("deferred");
  });
});

describe("rehearsal context — one snapshot per run", () => {
  it("carries the Saint Nick receipts audit in the context itself", () => {
    const ctx = resolveContext();
    expect(ctx.receiptsAudit).toBeDefined();
    expect(Array.isArray(ctx.receiptsAudit.packages)).toBe(true);
  });

  it("lets the orphan evaluator read an injected audit rather than a fresh one", () => {
    const ctx = resolveContext({
      receiptsAudit: {
        ...resolveContext().receiptsAudit,
        packages: [
          {
            packageId: "test.pkg",
            recipients: [{ recipientId: "r", granted: [{ facetId: "f", sources: [] }], withheld: [] }],
          } as never,
        ],
      },
    });
    const findings = detectOrphans(ctx);
    expect(
      findings.some(
        (f) => f.kind === "ACCEPTED_PACKAGE_WITH_INADEQUATE_PROVENANCE" && f.subject === "test.pkg",
      ),
    ).toBe(true);
  });
});
