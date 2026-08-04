// Decay impact attribution — window boundaries and classification.
import { describe, it, expect } from "vitest";
import {
  classifyImpact,
  impactWindows,
  withinWindow,
  attributeImpacts,
  summariseImpacts,
} from "../lib/decay-impact";
import type { DecayAuditEntry } from "../lib/decay-audit";
import type { SystemEventRow } from "@/modules/steward/types";

function entry(over: Partial<DecayAuditEntry> & { eventId: string; occurredAt: string }): DecayAuditEntry {
  return {
    name: "device.stale",
    rung: "stale",
    deviceCellId: "dev-1",
    deviceKey: null,
    deviceName: null,
    deviceKind: null,
    from: "live",
    ageSeconds: 100,
    overdueFactor: null,
    lastSeenAt: null,
    dedupKey: null,
    subscribers: [],
    ...over,
  } as DecayAuditEntry;
}

function ev(id: string, name: string, occurred_at: string, cell_id = "dev-1", payload: Record<string, unknown> = {}): SystemEventRow {
  return {
    id, name, occurred_at, cell_id,
    pillar: "steward", cell_kind: "device", payload, dedup_key: null,
  } as unknown as SystemEventRow;
}

describe("classifyImpact", () => {
  it("recognises blocked writes", () => {
    expect(classifyImpact("write.blocked")).toBe("blocked");
    expect(classifyImpact("job.update.refused")).toBe("blocked");
    expect(classifyImpact("sync.denied")).toBe("blocked");
  });
  it("recognises alerts and recovery", () => {
    expect(classifyImpact("device.alert.raised")).toBe("alert");
    expect(classifyImpact("device.heartbeat")).toBe("recovery");
  });
  it("falls back to a generic action", () => {
    expect(classifyImpact("quote.sent")).toBe("action");
  });
});

describe("impactWindows", () => {
  it("closes each window at the device's next transition", () => {
    const windows = impactWindows([
      entry({ eventId: "a", occurredAt: "2026-01-01T00:00:00Z" }),
      entry({ eventId: "b", occurredAt: "2026-01-01T01:00:00Z", rung: "silent" }),
    ]);
    expect(windows.find((w) => w.eventId === "a")?.to).toBe("2026-01-01T01:00:00Z");
    expect(windows.find((w) => w.eventId === "b")?.to).toBeNull();
  });

  it("keeps devices independent", () => {
    const windows = impactWindows([
      entry({ eventId: "a", occurredAt: "2026-01-01T00:00:00Z" }),
      entry({ eventId: "b", occurredAt: "2026-01-01T01:00:00Z", deviceCellId: "dev-2" }),
    ]);
    expect(windows.every((w) => w.to === null)).toBe(true);
  });

  it("skips entries with no device", () => {
    expect(impactWindows([entry({ eventId: "a", occurredAt: "x", deviceCellId: null })])).toHaveLength(0);
  });
});

describe("withinWindow", () => {
  const w = { eventId: "a", deviceCellId: "dev-1", from: "2026-01-01T00:00:00Z", to: "2026-01-01T01:00:00Z" };
  it("is inclusive of the start and exclusive of the end", () => {
    expect(withinWindow(w, "2026-01-01T00:00:00Z")).toBe(true);
    expect(withinWindow(w, "2026-01-01T01:00:00Z")).toBe(false);
    expect(withinWindow(w, "2025-12-31T23:59:59Z")).toBe(false);
  });
  it("treats an open window as unbounded", () => {
    expect(withinWindow({ ...w, to: null }, "2030-01-01T00:00:00Z")).toBe(true);
  });
});

describe("attributeImpacts", () => {
  const entries = [
    entry({ eventId: "a", occurredAt: "2026-01-01T00:00:00Z" }),
    entry({ eventId: "b", occurredAt: "2026-01-01T02:00:00Z", rung: "silent" }),
  ];

  it("buckets actions into the window they landed in", () => {
    const result = attributeImpacts(entries, [
      ev("e1", "write.blocked", "2026-01-01T00:30:00Z", "dev-1", { reason: "device silent" }),
      ev("e2", "quote.sent", "2026-01-01T03:00:00Z"),
    ]);
    expect(result['a']?.map((i) => i.eventId)).toEqual(["e1"]);
    expect(result['b']?.map((i) => i.eventId)).toEqual(["e2"]);
    expect(result['a']?.[0]?.summary).toBe("device silent");
    expect(result['a']?.[0]?.offsetSeconds).toBe(1800);
  });

  it("never counts a decay transition as its own impact", () => {
    const result = attributeImpacts(entries, [ev("e3", "device.silent", "2026-01-01T02:00:00Z")]);
    expect(result['a']).toEqual([]);
    expect(result['b']).toEqual([]);
  });

  it("ignores actions for other devices and events before the first transition", () => {
    const result = attributeImpacts(entries, [
      ev("e4", "write.blocked", "2026-01-01T00:30:00Z", "dev-9"),
      ev("e5", "write.blocked", "2025-12-31T00:00:00Z"),
    ]);
    expect(result['a']).toEqual([]);
    expect(result['b']).toEqual([]);
  });

  it("orders impacts oldest-first within a window", () => {
    const result = attributeImpacts(entries, [
      ev("late", "quote.sent", "2026-01-01T00:50:00Z"),
      ev("early", "quote.sent", "2026-01-01T00:10:00Z"),
    ]);
    expect(result['a']?.map((i) => i.eventId)).toEqual(["early", "late"]);
  });
});

describe("summariseImpacts", () => {
  it("tallies per kind", () => {
    const counts = summariseImpacts([
      { eventId: "1", name: "write.blocked", kind: "blocked", occurredAt: "x", offsetSeconds: 0, summary: null },
      { eventId: "2", name: "device.alert.raised", kind: "alert", occurredAt: "x", offsetSeconds: 0, summary: null },
      { eventId: "3", name: "quote.sent", kind: "action", occurredAt: "x", offsetSeconds: 0, summary: null },
    ]);
    expect(counts).toEqual({ blocked: 1, alert: 1, recovery: 0, action: 1 });
  });
});
