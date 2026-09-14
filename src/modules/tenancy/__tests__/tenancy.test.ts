import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { mayActivate, MEMBERSHIP_WITHHELD } from "../types";
import { FIXTURE_MANIFESTS, findManifest, FIXTURE_ROWS_LOADED } from "../fixtures";

describe("tenancy — active business context", () => {
  const memberships = [
    { organisation_id: "org-a", state: "active" as const },
    { organisation_id: "org-b", state: "inactive" as const },
  ];

  it("allows switching only into an organisation with active membership", () => {
    expect(mayActivate(memberships, "org-a")).toBe(true);
    expect(mayActivate(memberships, "org-b")).toBe(false);
    expect(mayActivate(memberships, "org-c")).toBe(false);
  });

  it("membership grants nothing beyond the business it names", () => {
    expect(MEMBERSHIP_WITHHELD).toContain("cross-organisation read or write of operational records");
    expect(MEMBERSHIP_WITHHELD).toContain("platform administration across tenants");
  });
});

describe("fixture manifests", () => {
  it("registers exactly the three authorised books with their declared counts", () => {
    expect(FIXTURE_MANIFESTS.map((m) => m.fixture_id)).toEqual([
      "TBP-90D-2026-05-01",
      "TFP-90D-2026-05-01",
      "TBM-90D-2026-05-01",
    ]);
    expect(findManifest("TBP-90D-2026-05-01")!.counts).toEqual({
      customers: 42, leads: 58, jobs: 34, quotes: 58, invoices: 34,
      payments: 49, photo_evidence: 117, messages: 122, time_entries: 214,
    });
    expect(findManifest("TFP-90D-2026-05-01")!.counts).toEqual({
      customers: 59, leads: 91, jobs: 72, quotes: 91, invoices: 71,
      payments: 77, photo_evidence: 256, messages: 235, time_entries: 103,
    });
    expect(findManifest("TBM-90D-2026-05-01")!.counts).toEqual({
      customers: 48, leads: 73, jobs: 51, quotes: 73, invoices: 50,
      payments: 70, photo_evidence: 182, messages: 164, time_entries: 97,
    });
  });

  it("every fixture book is synthetic, Brisbane, AUD, 10% GST over the same period", () => {
    for (const m of FIXTURE_MANIFESTS) {
      expect(m.synthetic).toBe(true);
      expect(m.timezone).toBe("Australia/Brisbane");
      expect(m.currency).toBe("AUD");
      expect(m.gst_rate).toBe(0.1);
      expect(m.period_start).toBe("2026-05-01");
      expect(m.period_end).toBe("2026-07-31");
    }
  });

  it("does not claim the detailed rows are loaded", () => {
    expect(FIXTURE_ROWS_LOADED).toBe(false);
  });

  it("keeps these books distinct from the older unrecovered corpus", () => {
    const src = readFileSync("src/modules/tenancy/fixtures.ts", "utf8");
    expect(src).toMatch(/NOT the older, unrecovered/);
  });
});
