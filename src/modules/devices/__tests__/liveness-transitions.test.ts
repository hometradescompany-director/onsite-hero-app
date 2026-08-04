import { describe, expect, it } from "vitest";
import {
  planLivenessTransitions,
  planLivenessEvents,
  dedupKeyFor,
} from "../lib/liveness-transitions";
import type { DeviceRow } from "../types";

const NOW = new Date("2026-08-04T12:00:00.000Z");

function device(over: Partial<DeviceRow> = {}): DeviceRow {
  return {
    id: "d1",
    device_id: "sensor-a",
    name: null,
    kind: "sensor", // expected interval 300s
    status: "trusted",
    owner_user_id: null,
    linked_entity_kind: null,
    linked_entity_id: null,
    last_seen_at: NOW.toISOString(),
    last_seen_ip: null,
    public_key: null,
    capabilities: ["read"],
    metadata: {},
    created_at: NOW.toISOString(),
    updated_at: NOW.toISOString(),
    ...over,
  };
}

function ago(seconds: number) {
  return new Date(NOW.getTime() - seconds * 1000).toISOString();
}

describe("planLivenessTransitions", () => {
  it("says nothing about live or idle devices", () => {
    const rows = [device({ last_seen_at: ago(60) }), device({ id: "d2", last_seen_at: ago(600) })];
    expect(planLivenessTransitions(rows, NOW)).toEqual([]);
  });

  it("announces a crossing into stale with from/to", () => {
    const [t] = planLivenessTransitions([device({ last_seen_at: ago(1_800) })], NOW);
    expect(t.to).toBe("stale");
    expect(t.from).toBe("idle");
    expect(t.ageSeconds).toBe(1_800);
  });

  it("announces a crossing into silent", () => {
    const [t] = planLivenessTransitions([device({ last_seen_at: ago(50_000) })], NOW);
    expect(t.to).toBe("silent");
    expect(t.from).toBe("stale");
  });

  it("stays quiet about revoked devices", () => {
    expect(planLivenessTransitions([device({ status: "revoked", last_seen_at: ago(50_000) })], NOW)).toEqual([]);
  });

  it("stays quiet about devices that have never been seen", () => {
    expect(planLivenessTransitions([device({ last_seen_at: null })], NOW)).toEqual([]);
  });

  it("produces a stable dedup key per device, rung and heartbeat", () => {
    const d = device({ last_seen_at: ago(1_800) });
    const a = planLivenessTransitions([d], NOW)[0];
    const b = planLivenessTransitions([d], new Date(NOW.getTime() + 60_000))[0];
    expect(a.dedupKey).toBe(b.dedupKey);
    expect(a.dedupKey).toBe(dedupKeyFor(d, "stale"));
  });

  it("gives a new dedup key once the device heartbeats again and re-decays", () => {
    const first = planLivenessTransitions([device({ last_seen_at: ago(1_800) })], NOW)[0];
    const second = planLivenessTransitions([device({ last_seen_at: ago(1_900) })], NOW)[0];
    expect(first.dedupKey).not.toBe(second.dedupKey);
  });

  it("changes dedup key when the rung deepens", () => {
    const d = device({ last_seen_at: ago(1_800) });
    expect(dedupKeyFor(d, "stale")).not.toBe(dedupKeyFor(d, "silent"));
  });
});

describe("planLivenessEvents", () => {
  it("maps rungs onto canonical event names on the operations pillar", () => {
    const events = planLivenessEvents(
      [device({ last_seen_at: ago(1_800) }), device({ id: "d2", device_id: "sensor-b", last_seen_at: ago(50_000) })],
      NOW,
    );
    expect(events.map((e) => e.name)).toEqual(["device.stale", "device.silent"]);
    expect(events.every((e) => e.pillar === "operations" && e.cellKind === "device")).toBe(true);
    expect(events[0].payload).toMatchObject({ device_id: "sensor-a", from: "idle", to: "stale" });
    expect(events[0].dedupKey).toContain("device.liveness:d1:stale:");
  });

  it("rounds the overdue factor to two decimals", () => {
    const [e] = planLivenessEvents([device({ last_seen_at: ago(1_234) })], NOW);
    expect(e.payload?.overdue_factor).toBe(4.11);
  });
});
