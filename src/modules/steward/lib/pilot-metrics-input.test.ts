import { describe, it, expect } from "vitest";
import { pilotMeasurementInput } from "./pilot-metrics-input";

describe("Steward pilot input boundary", () => {
  it("requires a dated window for credit figures", () => {
    expect(pilotMeasurementInput.safeParse({ runCredits: { database: 5 } }).success).toBe(false);
  });
  it("rejects negative credits and reversed windows", () => {
    expect(pilotMeasurementInput.safeParse({ windowStart: "2026-12-05T00:00:00Z", windowEnd: "2026-12-04T00:00:00Z", runCredits: { database: 5 } }).success).toBe(false);
    expect(pilotMeasurementInput.safeParse({ windowStart: "2026-12-04T00:00:00Z", windowEnd: "2026-12-05T00:00:00Z", runCredits: { database: -1 } }).success).toBe(false);
  });
  it("rejects caller-supplied actor fields", () => {
    expect(pilotMeasurementInput.safeParse({ recordedBy: "owner" }).success).toBe(false);
  });
  it("preserves unknown Realtime and distinguishes recorded deductions", () => {
    const input = pilotMeasurementInput.parse({ windowStart: "2026-11-25T00:00:00Z", windowEnd: "2026-12-06T00:00:00Z", creditBasis: "recorded", runCredits: { database: 4.273152744, realtime: null } });
    expect(input.runCredits?.realtime).toBeNull();
    expect(input.creditBasis).toBe("recorded");
  });
});
