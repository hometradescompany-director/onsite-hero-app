import { describe, it, expect } from "vitest";
import {
  patternMatches,
  subscribersFor,
  buildDecayAudit,
  type SubscriptionRecord,
} from "../lib/decay-audit";
import type { SystemEventRow } from "@/modules/steward/types";

const subs: SubscriptionRecord[] = [
  { registry_kind: "maintenance", event_pattern: "device.stale", handler: "flagMaintenance", is_active: true },
  { registry_kind: "trust", event_pattern: "device.*", handler: "recomputeTrust", is_active: true },
  { registry_kind: "audit_log", event_pattern: "*", handler: null, is_active: true },
  { registry_kind: "retired", event_pattern: "device.silent", handler: "old", is_active: false },
];

function ev(over: Partial<SystemEventRow>): SystemEventRow {
  return {
    id: "e1",
    name: "device.stale",
    pillar: "operations",
    actor_user_id: null,
    cell_kind: "device",
    cell_id: "d1",
    payload: { device_id: "sensor-1", from: "idle", age_seconds: 1200, overdue_factor: 4, last_seen_at: "2026-08-04T10:00:00.000Z" },
    occurred_at: "2026-08-04T10:20:00.000Z",
    created_at: "2026-08-04T10:20:00.000Z",
    dedup_key: "device.liveness:d1:stale:2026-08-04T10:00:00.000Z",
    ...over,
  } as SystemEventRow;
}

describe("patternMatches", () => {
  it("matches exact, prefix and wildcard patterns", () => {
    expect(patternMatches("device.stale", "device.stale")).toBe(true);
    expect(patternMatches("device.stale", "device.silent")).toBe(false);
    expect(patternMatches("device.", "device.silent")).toBe(true);
    expect(patternMatches("device.*", "device.silent")).toBe(true);
    expect(patternMatches("*", "device.silent")).toBe(true);
    expect(patternMatches("", "device.silent")).toBe(false);
    expect(patternMatches("job.*", "device.stale")).toBe(false);
  });
});

describe("subscribersFor", () => {
  it("returns only active matching subscriptions", () => {
    const found = subscribersFor(subs, "device.silent").map((s) => s.registryKind);
    expect(found).toEqual(["trust", "audit_log"]);
  });
});

describe("buildDecayAudit", () => {
  it("keeps only decay events, newest first, with device context and subscribers", () => {
    const entries = buildDecayAudit(
      [
        ev({ id: "a", occurred_at: "2026-08-04T10:00:00.000Z" }),
        ev({ id: "b", name: "device.silent", occurred_at: "2026-08-04T12:00:00.000Z" }),
        ev({ id: "c", name: "device.seen" }),
      ],
      subs,
      { d1: { name: "Roof sensor", kind: "sensor" } },
    );

    expect(entries.map((e) => e.eventId)).toEqual(["b", "a"]);
    expect(entries[0].rung).toBe("silent");
    expect(entries[0].deviceName).toBe("Roof sensor");
    expect(entries[1].subscribers.map((s) => s.registryKind)).toEqual(["maintenance", "trust", "audit_log"]);
    expect(entries[1].ageSeconds).toBe(1200);
    expect(entries[1].dedupKey).toContain("device.liveness:d1:stale");
  });
});
