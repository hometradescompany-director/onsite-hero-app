import { describe, expect, it } from "vitest";

import { HOLON_TEMPLATES } from "@/modules/holons/taxonomy";
import { buildReceiptsAudit, demonstrationLedger } from "../lib/receipts-audit";

const audit = buildReceiptsAudit();

describe("receipts / reconciliation audit lens", () => {
  it("is deterministic and labelled as a demonstration lens", () => {
    expect(buildReceiptsAudit()).toEqual(audit);
    expect(audit.disclaimer).toMatch(/no receipt store is persisted/i);
    expect(audit.disclaimer).toMatch(/delivery is not activation/i);
  });

  it("groups by package first, then recipients, and keeps every recipient a template", () => {
    const accepted = audit.packages.find((p) => p.packageId === "wp-wet-area-callbacks")!;
    expect(accepted.eligible).toBe(true);
    expect(accepted.recipients.map((r) => r.recipientId)).toEqual([
      "plumber",
      "bookkeeper",
      "roof-plumber-guttering-specialist",
      "painter-and-decorator",
    ]);
    for (const recipient of accepted.recipients) expect(recipient.standing).toBe("template");
    expect(accepted.standingAfterDelivery).toBe("template");
    expect(HOLON_TEMPLATES.every((t) => t.maturityState === "template")).toBe(true);
  });

  it("distinguishes accepted, rejected, deferred and not_applicable outcomes with reasons", () => {
    const accepted = audit.packages[0]!;
    const outcomes = Object.fromEntries(
      accepted.recipients.map((r) => [r.recipientId, r.outcome] as const),
    );
    expect(outcomes["plumber"]).toBe("accepted");
    expect(outcomes["bookkeeper"]).toBe("rejected");
    expect(outcomes["roof-plumber-guttering-specialist"]).toBe("deferred");
    expect(outcomes["painter-and-decorator"]).toBe("not_applicable");
    for (const recipient of accepted.recipients) {
      expect(recipient.outcomeReason.length).toBeGreaterThan(10);
      for (const withheld of recipient.withheld) expect(withheld.explanation.length).toBeGreaterThan(20);
    }
  });

  it("surfaces contradictions rather than collapsing them into a warning", () => {
    const plumber = audit.packages[0]!.recipients.find((r) => r.recipientId === "plumber")!;
    expect(plumber.granted[0]!.contradictions).toEqual([
      "A second dataset shows no clustering in detached new builds.",
    ]);
    expect(plumber.granted[0]!.sources.length).toBeGreaterThan(0);
  });

  it("records the refused package with reasons and no recipients", () => {
    const refused = audit.packages.find((p) => p.packageId === "wp-unsourced-claim")!;
    expect(refused.eligible).toBe(false);
    expect(refused.recipients).toEqual([]);
    expect(refused.refusals.map((r) => r.code).sort()).toEqual([
      "contradiction_exceeds_standing",
      "missing_source_refs",
      "source_not_mounted",
    ]);
  });

  it("reports the three fixture books as recovered_external_not_mounted", () => {
    const source = audit.sourceRegistrations[0]!;
    expect(source.state).toBe("recovered_external_not_mounted");
    expect(source.books.map((b) => b.fixtureId)).toEqual([
      "TBM-90D-2026-05-01",
      "TFP-90D-2026-05-01",
      "TBP-90D-2026-05-01",
    ]);
    expect(source.history.map((h) => h.state)).toEqual([
      "not_located",
      "recovered_external_not_mounted",
    ]);
    expect(source.statement).toMatch(/have not been mounted/i);
  });

  it("reconciles the demonstration ledger explicitly", () => {
    const ledger = demonstrationLedger();
    // A deferred opening proves delivery, not acceptance.
    expect(ledger.accepted).toEqual(["plumber"]);
    expect(ledger.openedNotAccepted).toEqual(["roof-plumber-guttering-specialist"]);
    expect(ledger.declined).toEqual(["bookkeeper"]);
    expect(ledger.outstanding).toEqual([]);
    expect(ledger.complete).toBe(true);
    expect(ledger.decided).toBe(false);
  });
});
