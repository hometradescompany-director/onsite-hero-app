import { describe, it, expect } from "vitest";
import {
  DEFAULT_POLICIES, POLICY_KINDS, defaultPolicyFor, validatePolicy, isPolicyValid,
  sanitisePolicy, resolvePolicies, policyFor, isCustomised, formatDuration, isPolicyKind,
  type LivenessPolicyRow,
} from "../lib/thresholds";
import { deriveFreshness, summariseFleet } from "../lib/freshness";
import type { DeviceRow } from "../types";

const NOW = new Date("2026-08-04T12:00:00.000Z");
const ago = (s: number) => new Date(NOW.getTime() - s * 1000).toISOString();

const device = (over: Partial<DeviceRow> = {}): DeviceRow => ({
  id: "1", device_id: "d1", name: null, kind: "sensor", status: "trusted",
  owner_user_id: null, linked_entity_kind: null, linked_entity_id: null,
  last_seen_at: ago(60), last_seen_ip: null, public_key: null,
  capabilities: ["read"], metadata: {}, created_at: NOW.toISOString(), updated_at: NOW.toISOString(),
  ...over,
});

describe("threshold defaults", () => {
  it("provides a safe default for every kind", () => {
    for (const kind of POLICY_KINDS) {
      const p = defaultPolicyFor(kind);
      expect(isPolicyValid(p)).toBe(true);
      expect(p.staleFactor).toBeGreaterThan(p.idleFactor);
    }
  });

  it("recognises only known kinds", () => {
    expect(isPolicyKind("sensor")).toBe(true);
    expect(isPolicyKind("toaster")).toBe(false);
    expect(isPolicyKind(null)).toBe(false);
  });

  it("reports customisation against the default", () => {
    expect(isCustomised("sensor", defaultPolicyFor("sensor"))).toBe(false);
    expect(isCustomised("sensor", { ...defaultPolicyFor("sensor"), idleFactor: 4 })).toBe(true);
  });
});

describe("validatePolicy", () => {
  const base = { expectedIntervalSeconds: 300, idleFactor: 3, staleFactor: 12 };

  it("accepts a sane policy", () => {
    expect(validatePolicy(base)).toEqual({});
  });

  it("rejects a non-numeric or fractional interval", () => {
    expect(validatePolicy({ ...base, expectedIntervalSeconds: NaN }).expectedIntervalSeconds).toBeTruthy();
    expect(validatePolicy({ ...base, expectedIntervalSeconds: 60.5 }).expectedIntervalSeconds).toBeTruthy();
  });

  it("rejects out-of-range intervals", () => {
    expect(validatePolicy({ ...base, expectedIntervalSeconds: 10 }).expectedIntervalSeconds).toBeTruthy();
    expect(validatePolicy({ ...base, expectedIntervalSeconds: 999_999 }).expectedIntervalSeconds).toBeTruthy();
  });

  it("rejects factors at or below 1", () => {
    expect(validatePolicy({ ...base, idleFactor: 1 }).idleFactor).toBeTruthy();
    expect(validatePolicy({ ...base, idleFactor: 0 }).idleFactor).toBeTruthy();
  });

  it("requires the silent factor to exceed the stale factor", () => {
    expect(validatePolicy({ ...base, staleFactor: 3 }).staleFactor).toBeTruthy();
    expect(validatePolicy({ ...base, staleFactor: 2 }).staleFactor).toBeTruthy();
    expect(validatePolicy({ ...base, staleFactor: 3.5 })).toEqual({});
  });

  it("rejects factors above their ceiling", () => {
    expect(validatePolicy({ ...base, idleFactor: 5_000 }).idleFactor).toBeTruthy();
    expect(validatePolicy({ ...base, staleFactor: 50_000 }).staleFactor).toBeTruthy();
  });
});

describe("sanitisePolicy / resolvePolicies", () => {
  it("falls back to the default for an invalid policy", () => {
    expect(sanitisePolicy("sensor", { expectedIntervalSeconds: 1, idleFactor: 3, staleFactor: 12 }))
      .toEqual(defaultPolicyFor("sensor"));
  });

  it("keeps a valid policy", () => {
    const p = { expectedIntervalSeconds: 600, idleFactor: 2, staleFactor: 8 };
    expect(sanitisePolicy("sensor", p)).toEqual(p);
  });

  it("folds stored rows over the defaults", () => {
    const rows: LivenessPolicyRow[] = [
      { kind: "sensor", expected_interval_seconds: 120, idle_factor: "2", stale_factor: "6" },
    ];
    const map = resolvePolicies(rows);
    expect(map.sensor).toEqual({ expectedIntervalSeconds: 120, idleFactor: 2, staleFactor: 6 });
    expect(map.desktop).toEqual(defaultPolicyFor("desktop"));
  });

  it("ignores unknown kinds and invalid rows", () => {
    const rows: LivenessPolicyRow[] = [
      { kind: "toaster", expected_interval_seconds: 120, idle_factor: 2, stale_factor: 6 },
      { kind: "mobile", expected_interval_seconds: 5, idle_factor: 2, stale_factor: 1 },
    ];
    const map = resolvePolicies(rows);
    expect(map.mobile).toEqual(defaultPolicyFor("mobile"));
    expect(Object.keys(map).sort()).toEqual([...POLICY_KINDS].sort());
  });

  it("handles null input", () => {
    expect(resolvePolicies(null)).toEqual(DEFAULT_POLICIES);
  });

  it("resolves an unknown device kind to the unknown policy", () => {
    expect(policyFor(null)).toEqual(defaultPolicyFor("unknown"));
    expect(policyFor("sensor")).toEqual(defaultPolicyFor("sensor"));
  });
});

describe("configured thresholds drive derivation", () => {
  it("uses defaults when no policies are supplied", () => {
    expect(deriveFreshness(device({ last_seen_at: ago(60) }), NOW).liveness).toBe("live");
    expect(deriveFreshness(device({ last_seen_at: ago(600) }), NOW).liveness).toBe("idle");
    expect(deriveFreshness(device({ last_seen_at: ago(2_000) }), NOW).liveness).toBe("stale");
    expect(deriveFreshness(device({ last_seen_at: ago(20_000) }), NOW).liveness).toBe("silent");
  });

  it("tightens the ladder when the interval is shortened", () => {
    const policies = resolvePolicies([
      { kind: "sensor", expected_interval_seconds: 60, idle_factor: 2, stale_factor: 4 },
    ]);
    const reading = deriveFreshness(device({ last_seen_at: ago(600) }), NOW, policies);
    expect(reading.expectedIntervalSeconds).toBe(60);
    expect(reading.liveness).toBe("silent");
  });

  it("loosens the ladder when factors are widened", () => {
    const policies = resolvePolicies([
      { kind: "sensor", expected_interval_seconds: 300, idle_factor: 100, stale_factor: 400 },
    ]);
    expect(deriveFreshness(device({ last_seen_at: ago(20_000) }), NOW, policies).liveness).toBe("idle");
  });

  it("re-rolls the fleet summary under configured thresholds", () => {
    const rows = [device({ id: "a", last_seen_at: ago(600) }), device({ id: "b", last_seen_at: ago(60) })];
    expect(summariseFleet(rows, NOW).byLiveness.idle).toBe(1);
    const policies = resolvePolicies([
      { kind: "sensor", expected_interval_seconds: 1_200, idle_factor: 3, stale_factor: 12 },
    ]);
    const tuned = summariseFleet(rows, NOW, policies);
    expect(tuned.byLiveness.live).toBe(2);
    expect(tuned.byLiveness.idle).toBe(0);
  });
});

describe("formatDuration", () => {
  it("renders each magnitude", () => {
    expect(formatDuration(45)).toBe("45s");
    expect(formatDuration(300)).toBe("5m");
    expect(formatDuration(14_400)).toBe("4h");
    expect(formatDuration(172_800)).toBe("2d");
    expect(formatDuration(NaN)).toBe("—");
  });
});
