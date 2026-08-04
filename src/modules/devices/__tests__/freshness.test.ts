import { describe, it, expect } from "vitest";
import {
  deriveFreshness, deriveTrust, summariseFleet, expectedIntervalSeconds, formatAge,
} from "../lib/freshness";
import type { DeviceRow } from "../types";

const NOW = new Date("2026-08-04T12:00:00.000Z");
const agoS = (s: number) => new Date(NOW.getTime() - s * 1000).toISOString();

function device(patch: Partial<DeviceRow> = {}): DeviceRow {
  return {
    id: "d1", device_id: "dev-1", name: "Test", kind: "sensor", status: "trusted",
    owner_user_id: null, linked_entity_kind: null, linked_entity_id: null,
    last_seen_at: agoS(10), last_seen_ip: null, public_key: null,
    capabilities: ["emit:device.seen"], metadata: {},
    created_at: NOW.toISOString(), updated_at: NOW.toISOString(),
    ...patch,
  };
}

describe("heartbeat freshness", () => {
  it("uses kind-specific expected intervals", () => {
    expect(expectedIntervalSeconds("sensor")).toBeLessThan(expectedIntervalSeconds("desktop"));
    expect(expectedIntervalSeconds(null)).toBe(expectedIntervalSeconds("other"));
  });

  it("walks the ladder live -> idle -> stale -> silent", () => {
    expect(deriveFreshness(device({ last_seen_at: agoS(60) }), NOW).liveness).toBe("live");
    expect(deriveFreshness(device({ last_seen_at: agoS(600) }), NOW).liveness).toBe("idle");
    expect(deriveFreshness(device({ last_seen_at: agoS(2_400) }), NOW).liveness).toBe("stale");
    expect(deriveFreshness(device({ last_seen_at: agoS(86_400) }), NOW).liveness).toBe("silent");
  });

  it("treats missing or unparseable heartbeats as never_seen", () => {
    expect(deriveFreshness(device({ last_seen_at: null }), NOW).liveness).toBe("never_seen");
    expect(deriveFreshness(device({ last_seen_at: "not-a-date" }), NOW).ageSeconds).toBeNull();
  });

  it("never reports negative age under clock skew", () => {
    const future = new Date(NOW.getTime() + 60_000).toISOString();
    expect(deriveFreshness(device({ last_seen_at: future }), NOW).ageSeconds).toBe(0);
  });
});

describe("trust derivation", () => {
  it("requires human approval", () => {
    expect(deriveTrust(device({ status: "registered" }), NOW).standing).toBe("provisional");
    expect(deriveTrust(device({ status: "revoked" }), NOW).standing).toBe("untrusted");
    expect(deriveTrust(device({ status: "lost" }), NOW).standing).toBe("untrusted");
  });

  it("fails closed on an unknown status", () => {
    const t = deriveTrust(device({ status: "gremlin" as never }), NOW);
    expect(t.standing).toBe("untrusted");
    expect(t.acceptsWrites).toBe(false);
  });

  it("requires capabilities", () => {
    expect(deriveTrust(device({ capabilities: [] }), NOW).standing).toBe("degraded");
  });

  it("degrades on stale heartbeat and revokes trust on silence", () => {
    expect(deriveTrust(device({ last_seen_at: agoS(2_400) }), NOW).standing).toBe("degraded");
    expect(deriveTrust(device({ last_seen_at: agoS(86_400) }), NOW).standing).toBe("untrusted");
    expect(deriveTrust(device({ last_seen_at: null }), NOW).standing).toBe("degraded");
  });

  it("accepts writes only when approved, capable and reasonably fresh", () => {
    expect(deriveTrust(device(), NOW).acceptsWrites).toBe(true);
    expect(deriveTrust(device({ last_seen_at: agoS(600) }), NOW).acceptsWrites).toBe(true);
    expect(deriveTrust(device({ last_seen_at: agoS(2_400) }), NOW).acceptsWrites).toBe(false);
  });
});

describe("fleet summary", () => {
  it("rolls up liveness, standing and attention", () => {
    const s = summariseFleet([
      device({ id: "a" }),
      device({ id: "b", status: "registered" }),
      device({ id: "c", last_seen_at: agoS(86_400) }),
      device({ id: "d", status: "revoked", last_seen_at: agoS(86_400) }),
    ], NOW);

    expect(s.total).toBe(4);
    expect(s.byLiveness.live).toBe(2);
    expect(s.byLiveness.silent).toBe(2);
    expect(s.byStanding.trusted).toBe(1);
    expect(s.needingAttention).toBe(2); // registered + silent, revoked excluded
  });
});

describe("formatAge", () => {
  it("renders relative ages", () => {
    expect(formatAge(null)).toBe("never");
    expect(formatAge(30)).toBe("30s ago");
    expect(formatAge(120)).toBe("2m ago");
    expect(formatAge(7_200)).toBe("2h ago");
    expect(formatAge(172_800)).toBe("2d ago");
  });
});
