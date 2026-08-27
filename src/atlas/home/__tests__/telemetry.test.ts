import { beforeEach, describe, expect, it } from "vitest";
import {
  beginOverlayRepaint,
  cancelOverlayRepaint,
  completeOverlayRepaint,
  overlayRepaintTelemetry,
  pendingOverlayRepaints,
  resetOverlayTelemetry,
  subscribeOverlayRepaints,
} from "../telemetry";
import { observationOverlayCategories } from "../observation";

describe("overlay repaint telemetry", () => {
  beforeEach(() => resetOverlayTelemetry());

  it("measures nothing until a source has actually changed", () => {
    expect(completeOverlayRepaint()).toEqual([]);
    expect(overlayRepaintTelemetry().every((r) => r.count === 0)).toBe(true);
  });

  it("records one sample per affected category on repaint", () => {
    beginOverlayRepaint(["attention", "strained-edges"], "record:probe");
    expect(pendingOverlayRepaints().sort()).toEqual(["attention", "strained-edges"]);

    const measured = completeOverlayRepaint();
    expect(measured.map((s) => s.category).sort()).toEqual(["attention", "strained-edges"]);
    expect(measured.every((s) => s.ms >= 0)).toBe(true);
    expect(measured.every((s) => s.source === "record:probe")).toBe(true);
    expect(pendingOverlayRepaints()).toEqual([]);

    const attention = overlayRepaintTelemetry().find((r) => r.category === "attention")!;
    expect(attention.count).toBe(1);
    expect(attention.lastSource).toBe("record:probe");
    expect(attention.medianMs).not.toBeNull();
  });

  it("keeps the earliest start when a second change arrives before the repaint", () => {
    beginOverlayRepaint(["attention"], "first");
    beginOverlayRepaint(["attention"], "second");
    const [sample] = completeOverlayRepaint();
    expect(sample!.source).toBe("first");
  });

  it("counts a no-op observation as cancelled, never as a fast repaint", () => {
    beginOverlayRepaint(["provenance-ticks"], "record:noop");
    cancelOverlayRepaint();
    const row = overlayRepaintTelemetry().find((r) => r.category === "provenance-ticks")!;
    expect(row.count).toBe(0);
    expect(row.cancelled).toBe(1);
    expect(pendingOverlayRepaints()).toEqual([]);
  });

  it("notifies subscribers with the measured samples", () => {
    const seen: string[] = [];
    const off = subscribeOverlayRepaints((samples) => seen.push(...samples.map((s) => s.category)));
    beginOverlayRepaint(["standing-luminosity"], "record:x");
    completeOverlayRepaint();
    off();
    beginOverlayRepaint(["standing-luminosity"], "record:y");
    completeOverlayRepaint();
    expect(seen).toEqual(["standing-luminosity"]);
  });

  it("derives overlay categories from the observation itself", () => {
    expect(
      observationOverlayCategories({
        id: "a",
        objectId: "hub:htc",
        standing: "live-registered",
        source: "test",
        at: 1,
      }).sort(),
    ).toEqual(["standing-luminosity"]);

    expect(
      observationOverlayCategories({
        id: "b",
        objectId: "hub:htc",
        source: "test",
        at: 1,
        signal: { label: "l", detail: "d", tone: "steady", basis: "registry.ts" },
      }).sort(),
    ).toEqual(["provenance-ticks"]);

    expect(
      observationOverlayCategories({
        id: "c",
        objectId: "hub:htc",
        source: "test",
        at: 1,
        signal: { label: "l", detail: "d", tone: "attention", basis: "runtime health probe" },
      }).sort(),
    ).toEqual(["attention", "provenance-ticks", "strained-edges"]);
  });
});
