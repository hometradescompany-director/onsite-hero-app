import { describe, it, expect } from "vitest";
import {
  validateAlertRule, isAlertRuleValid, rowToRule, rowsToRules,
  planDeviceAlerts, planDeviceAlertEvents, alertToEvent, entryThresholdSeconds,
  describeRule, isAlertTrigger, MAX_SUBSCRIBERS,
  type AlertRule, type AlertRuleRow,
} from "../lib/alert-rules";
import { DEFAULT_POLICIES } from "../lib/thresholds";
import type { DeviceRow } from "../types";

const OP = "11111111-2222-4333-8444-555555555555";
const OP2 = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const NOW = new Date("2026-08-04T12:00:00.000Z");

function device(over: Partial<DeviceRow> = {}): DeviceRow {
  return {
    id: "dev-1", device_id: "sensor-a", name: "Roof sensor", kind: "sensor",
    status: "trusted", owner_user_id: null, linked_entity_kind: null, linked_entity_id: null,
    last_seen_at: NOW.toISOString(), last_seen_ip: null, public_key: null,
    capabilities: [], metadata: {}, created_at: NOW.toISOString(), updated_at: NOW.toISOString(),
    ...over,
  };
}

function rule(over: Partial<AlertRule> = {}): AlertRule {
  return {
    id: "rule-1", name: "Sensors silent", enabled: true, trigger: "silent",
    kind: null, minDurationSeconds: 0, minOverdueFactor: null, subscriberUserIds: [OP],
    ...over,
  };
}

/** Seconds of quiet for a sensor: interval 300, idle 3x (900), stale 12x (3600). */
const quietFor = (seconds: number) =>
  device({ last_seen_at: new Date(NOW.getTime() - seconds * 1000).toISOString() });

describe("alert rule validation", () => {
  it("accepts a well-formed rule", () => {
    expect(isAlertRuleValid(rule())).toBe(true);
  });

  it("requires a name", () => {
    expect(validateAlertRule({ ...rule(), name: "  " }).name).toBeTruthy();
  });

  it("rejects an unknown trigger", () => {
    expect(validateAlertRule({ ...rule(), trigger: "explode" }).trigger).toBeTruthy();
    expect(isAlertTrigger("explode")).toBe(false);
    expect(isAlertTrigger("stale_persisting")).toBe(true);
  });

  it("rejects an unknown device kind but allows null", () => {
    expect(validateAlertRule({ ...rule(), kind: "toaster" }).kind).toBeTruthy();
    expect(validateAlertRule({ ...rule(), kind: null }).kind).toBeUndefined();
  });

  it("rejects fractional, negative and oversized durations", () => {
    expect(validateAlertRule({ ...rule(), minDurationSeconds: 1.5 }).minDurationSeconds).toBeTruthy();
    expect(validateAlertRule({ ...rule(), minDurationSeconds: -1 }).minDurationSeconds).toBeTruthy();
    expect(validateAlertRule({ ...rule(), minDurationSeconds: 99_999_999 }).minDurationSeconds).toBeTruthy();
  });

  it("rejects an out-of-range overdue factor but allows null", () => {
    expect(validateAlertRule({ ...rule(), minOverdueFactor: 0.5 }).minOverdueFactor).toBeTruthy();
    expect(validateAlertRule({ ...rule(), minOverdueFactor: null }).minOverdueFactor).toBeUndefined();
  });

  it("requires at least one, and at most MAX_SUBSCRIBERS, operators", () => {
    expect(validateAlertRule({ ...rule(), subscriberUserIds: [] }).subscriberUserIds).toBeTruthy();
    const many = Array.from({ length: MAX_SUBSCRIBERS + 1 }, () => OP);
    expect(validateAlertRule({ ...rule(), subscriberUserIds: many }).subscriberUserIds).toBeTruthy();
  });

  it("rejects non-uuid operator ids", () => {
    expect(validateAlertRule({ ...rule(), subscriberUserIds: ["nope"] }).subscriberUserIds).toBeTruthy();
  });
});

describe("row folding", () => {
  const row: AlertRuleRow = {
    id: "rule-9", name: "Silent sensors", enabled: true, trigger: "silent",
    kind: "sensor", min_duration_seconds: 600, min_overdue_factor: "20",
    subscriber_user_ids: [OP, OP2],
  };

  it("coerces numeric strings and keeps subscribers", () => {
    const folded = rowToRule(row)!;
    expect(folded.minOverdueFactor).toBe(20);
    expect(folded.subscriberUserIds).toEqual([OP, OP2]);
  });

  it("drops rows that cannot be trusted", () => {
    expect(rowToRule({ ...row, trigger: "bogus" })).toBeNull();
    expect(rowToRule({ ...row, subscriber_user_ids: [] })).toBeNull();
    expect(rowsToRules([row, { ...row, id: "x", trigger: "bogus" }])).toHaveLength(1);
  });

  it("treats an unknown kind as fleet-wide rather than failing", () => {
    expect(rowToRule({ ...row, kind: "toaster" })!.kind).toBeNull();
  });
});

describe("entry thresholds", () => {
  it("uses the stale factor for silent and the idle factor for stale", () => {
    expect(entryThresholdSeconds("silent", "sensor", DEFAULT_POLICIES)).toBe(3600);
    expect(entryThresholdSeconds("stale_persisting", "sensor", DEFAULT_POLICIES)).toBe(900);
  });
});

describe("alert planning", () => {
  const opts = { policies: DEFAULT_POLICIES, now: NOW };

  it("raises nothing for a healthy fleet", () => {
    expect(planDeviceAlerts([device()], [rule()], opts)).toHaveLength(0);
  });

  it("raises a silent alert once the device passes the silent threshold", () => {
    const alerts = planDeviceAlerts([quietFor(7200)], [rule()], opts);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].trigger).toBe("silent");
    expect(alerts[0].severity).toBe("critical");
    expect(alerts[0].dwellSeconds).toBe(3600);
  });

  it("honours the configurable dwell threshold", () => {
    const strict = rule({ minDurationSeconds: 7200 });
    expect(planDeviceAlerts([quietFor(7200)], [strict], opts)).toHaveLength(0);
    expect(planDeviceAlerts([quietFor(14_400)], [strict], opts)).toHaveLength(1);
  });

  it("raises a stale-persisting alert only while stale, not once silent", () => {
    const staleRule = rule({ id: "r2", trigger: "stale_persisting" });
    expect(planDeviceAlerts([quietFor(1800)], [staleRule], opts)).toHaveLength(1);
    expect(planDeviceAlerts([quietFor(7200)], [staleRule], opts)).toHaveLength(0);
  });

  it("applies the optional overdue-factor gate", () => {
    const gated = rule({ minOverdueFactor: 50 });
    expect(planDeviceAlerts([quietFor(7200)], [gated], opts)).toHaveLength(0);
    expect(planDeviceAlerts([quietFor(20_000)], [gated], opts)).toHaveLength(1);
  });

  it("scopes rules by device kind", () => {
    const mobileOnly = rule({ kind: "mobile" });
    expect(planDeviceAlerts([quietFor(7200)], [mobileOnly], opts)).toHaveLength(0);
    expect(planDeviceAlerts([quietFor(7200)], [rule({ kind: "sensor" })], opts)).toHaveLength(1);
  });

  it("ignores disabled rules and rules with no subscribers", () => {
    expect(planDeviceAlerts([quietFor(7200)], [rule({ enabled: false })], opts)).toHaveLength(0);
    expect(planDeviceAlerts([quietFor(7200)], [{ ...rule(), subscriberUserIds: [] }], opts)).toHaveLength(0);
  });

  it("skips revoked and never-seen devices", () => {
    const revoked = { ...quietFor(7200), status: "revoked" as const };
    expect(planDeviceAlerts([revoked], [rule()], opts)).toHaveLength(0);
    expect(planDeviceAlerts([device({ last_seen_at: null })], [rule()], opts)).toHaveLength(0);
  });

  it("can raise for several rules over the same device", () => {
    const alerts = planDeviceAlerts([quietFor(7200)], [rule(), rule({ id: "rule-2" })], opts);
    expect(alerts).toHaveLength(2);
    expect(new Set(alerts.map((a) => a.dedupKey)).size).toBe(2);
  });
});

describe("event emission shape", () => {
  const opts = { policies: DEFAULT_POLICIES, now: NOW };

  it("pins last_seen_at into the dedup key so a quiet spell alerts once", () => {
    const d = quietFor(7200);
    const a1 = planDeviceAlerts([d], [rule()], opts)[0];
    const a2 = planDeviceAlerts([d], [rule()], { ...opts, now: new Date(NOW.getTime() + 60_000) })[0];
    expect(a1.dedupKey).toBe(a2.dedupKey);
  });

  it("allows a later relapse to alert again after a fresh heartbeat", () => {
    const first = planDeviceAlerts([quietFor(7200)], [rule()], opts)[0];
    const later = planDeviceAlerts([quietFor(9000)], [rule()], opts)[0];
    expect(first.dedupKey).not.toBe(later.dedupKey);
  });

  it("emits a canonical device.alert.raised event carrying its subscribers", () => {
    const event = alertToEvent(planDeviceAlerts([quietFor(7200)], [rule()], opts)[0]);
    expect(event.name).toBe("device.alert.raised");
    expect(event.pillar).toBe("operations");
    expect(event.cellKind).toBe("device");
    expect((event.payload as any).subscribers).toEqual([OP]);
    expect((event.payload as any).severity).toBe("critical");
  });

  it("plans events for the whole fleet in one pass", () => {
    const events = planDeviceAlertEvents(
      [quietFor(7200), { ...quietFor(9000), id: "dev-2", device_id: "sensor-b" }],
      [rule()],
      opts,
    );
    expect(events).toHaveLength(2);
  });
});

describe("rule description", () => {
  it("reads as a sentence an operator can check", () => {
    expect(describeRule(rule({ kind: "sensor", minDurationSeconds: 3600, minOverdueFactor: 20 })))
      .toBe("Notify when sensor devices is silent for more than 1h past the threshold, and is at least 20× overdue.");
  });
});
