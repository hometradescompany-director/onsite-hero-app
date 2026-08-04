// Device transition log — pure selection and grouping tests.
import { describe, it, expect } from "vitest";
import {
  filterTransitions,
  groupTransitionsByDevice,
  summariseEdges,
  serverRungFor,
  edgeOf,
  matchesFilter,
} from "@/modules/devices/lib/transition-log";
import type { DecayAuditEntry } from "@/modules/devices/lib/decay-audit";

function entry(over: Partial<DecayAuditEntry> = {}): DecayAuditEntry {
  return {
    eventId: Math.random().toString(36).slice(2),
    name: "device.stale",
    rung: "stale",
    occurredAt: "2026-08-01T10:00:00.000Z",
    deviceCellId: "dev-1",
    deviceKey: "sensor-a",
    deviceName: "Sensor A",
    deviceKind: "sensor",
    from: "idle",
    ageSeconds: 1200,
    overdueFactor: 4,
    lastSeenAt: "2026-08-01T09:40:00.000Z",
    dedupKey: null,
    subscribers: [],
    ...over,
  };
}

describe("transition selection", () => {
  const entries = [
    entry({ from: "idle", rung: "stale", occurredAt: "2026-08-01T10:00:00.000Z" }),
    entry({ from: "stale", rung: "silent", name: "device.silent", occurredAt: "2026-08-01T12:00:00.000Z" }),
    entry({ from: "idle", rung: "stale", deviceCellId: "dev-2", deviceKey: "tablet-b", deviceName: "Tablet B", occurredAt: "2026-08-01T11:00:00.000Z" }),
  ];

  it("returns everything, newest first, with no filter", () => {
    const out = filterTransitions(entries);
    expect(out).toHaveLength(3);
    expect(out.map((e) => e.occurredAt)).toEqual([
      "2026-08-01T12:00:00.000Z",
      "2026-08-01T11:00:00.000Z",
      "2026-08-01T10:00:00.000Z",
    ]);
  });

  it("filters by the arriving state", () => {
    expect(filterTransitions(entries, { from: "all", to: "silent" })).toHaveLength(1);
    expect(filterTransitions(entries, { from: "all", to: "stale" })).toHaveLength(2);
  });

  it("filters by the departing state", () => {
    expect(filterTransitions(entries, { from: "stale", to: "all" })).toHaveLength(1);
    expect(filterTransitions(entries, { from: "idle", to: "all" })).toHaveLength(2);
  });

  it("filters by both ends of the edge", () => {
    expect(filterTransitions(entries, { from: "idle", to: "silent" })).toHaveLength(0);
    expect(filterTransitions(entries, { from: "stale", to: "silent" })).toHaveLength(1);
  });

  it("names the edge and matches it", () => {
    expect(edgeOf(entries[1])).toBe("stale→silent");
    expect(edgeOf(entry({ from: null }))).toBe("unknown→stale");
    expect(matchesFilter(entries[0], { from: "idle", to: "stale" })).toBe(true);
    expect(matchesFilter(entries[0], { from: "stale", to: "stale" })).toBe(false);
  });

  it("maps the to-filter onto the rung the spine understands", () => {
    expect(serverRungFor({ from: "idle", to: "all" })).toBe("all");
    expect(serverRungFor({ from: "all", to: "silent" })).toBe("silent");
    expect(serverRungFor({ from: "all", to: "stale" })).toBe("stale");
  });
});

describe("grouping by device", () => {
  it("gathers transitions under each device, most recently affected first", () => {
    const groups = groupTransitionsByDevice([
      entry({ occurredAt: "2026-08-01T10:00:00.000Z" }),
      entry({ occurredAt: "2026-08-01T13:00:00.000Z", rung: "silent", from: "stale", name: "device.silent" }),
      entry({ deviceCellId: "dev-2", deviceKey: "tablet-b", deviceName: "Tablet B", occurredAt: "2026-08-01T11:00:00.000Z" }),
    ]);

    expect(groups.map((g) => g.key)).toEqual(["dev-1", "dev-2"]);
    expect(groups[0].counts).toEqual({ total: 2, stale: 1, silent: 1 });
    expect(groups[0].transitions[0].occurredAt).toBe("2026-08-01T13:00:00.000Z");
    expect(groups[0].latestAt).toBe("2026-08-01T13:00:00.000Z");
    expect(groups[1].deviceName).toBe("Tablet B");
  });

  it("keeps an unattributed bucket rather than dropping ownerless silence", () => {
    const groups = groupTransitionsByDevice([
      entry({ deviceCellId: null, deviceKey: null, deviceName: null }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("unattributed");
    expect(groups[0].counts.total).toBe(1);
  });

  it("returns nothing for an empty log", () => {
    expect(groupTransitionsByDevice([])).toEqual([]);
    expect(summariseEdges([])).toEqual([]);
  });
});

describe("edge summary", () => {
  it("counts each from→to edge, busiest first", () => {
    const summary = summariseEdges([
      entry({ from: "idle", rung: "stale" }),
      entry({ from: "idle", rung: "stale" }),
      entry({ from: "stale", rung: "silent" }),
    ]);
    expect(summary).toEqual([
      { edge: "idle→stale", count: 2 },
      { edge: "stale→silent", count: 1 },
    ]);
  });
});
