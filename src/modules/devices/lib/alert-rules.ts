// Device alert rules — pure policy layer over the freshness ladder.
//
// `liveness-transitions.ts` announces *that* a device crossed a rung.
// That is a fact about the fleet. An alert is a different thing: a human
// declared, in advance, which of those facts are worth waking someone for,
// and how long the quiet must persist before it counts.
//
// This module owns only the decision. It stores nothing, reads no clock of
// its own, and sends nothing — it plans alerts, and the caller emits them on
// the event spine where subscribers already know how to dedupe and retry
// (see SUBSCRIBING.md).
//
// Idempotency: one alert per rule, per device, per quiet spell. The dedup key
// pins the device's `last_seen_at`, so a fresh heartbeat ends the spell and a
// later relapse is allowed to raise again — exactly once.

import type { DeviceRow } from "../types";
import { deriveFreshness, type Liveness } from "./freshness";
import { policyFor, isPolicyKind, type LivenessPolicyMap, type PolicyKind } from "./thresholds";
import type { AdminEmitEvent } from "@/modules/steward/lib/admin-emit";

/** What kind of quiet a rule watches for. */
export type AlertTrigger = "silent" | "stale_persisting";

export const ALERT_TRIGGERS: AlertTrigger[] = ["silent", "stale_persisting"];

export const ALERT_TRIGGER_LABELS: Record<AlertTrigger, string> = {
  silent: "Device goes silent",
  stale_persisting: "Device stays stale",
};

export const ALERT_TRIGGER_HINTS: Record<AlertTrigger, string> = {
  silent: "Raised once the device has passed the silent threshold and stayed there.",
  stale_persisting: "Raised while the device is stale and has not yet gone silent.",
};

/** The liveness rung each trigger watches. */
const TRIGGER_LIVENESS: Record<AlertTrigger, Liveness> = {
  silent: "silent",
  stale_persisting: "stale",
};

export type AlertSeverity = "warning" | "critical";

export const TRIGGER_SEVERITY: Record<AlertTrigger, AlertSeverity> = {
  silent: "critical",
  stale_persisting: "warning",
};

export interface AlertRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: AlertTrigger;
  /** null = every device kind. */
  kind: PolicyKind | null;
  /** Seconds the device must remain past the rung's entry point. */
  minDurationSeconds: number;
  /** Optional extra gate on how overdue the heartbeat is. */
  minOverdueFactor: number | null;
  /** Operators notified when this rule fires. */
  subscriberUserIds: string[];
}

/** Row shape stored in `device_alert_rules`. */
export interface AlertRuleRow {
  id: string;
  name: string;
  enabled: boolean;
  trigger: string;
  kind: string | null;
  min_duration_seconds: number;
  min_overdue_factor: number | string | null;
  subscriber_user_ids: string[] | null;
  created_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface PlannedAlert {
  ruleId: string;
  ruleName: string;
  trigger: AlertTrigger;
  severity: AlertSeverity;
  deviceId: string;
  deviceKey: string;
  deviceName: string | null;
  kind: PolicyKind;
  liveness: Liveness;
  ageSeconds: number;
  /** Seconds spent beyond the rung's entry point. */
  dwellSeconds: number;
  thresholdSeconds: number;
  overdueFactor: number | null;
  lastSeenAt: string | null;
  subscriberUserIds: string[];
  dedupKey: string;
}

// ---------------------------------------------------------------------------
// Validation — mirrored by the database CHECK constraints.
// ---------------------------------------------------------------------------

export const DURATION_MIN_S = 0;
export const DURATION_MAX_S = 2_592_000; // 30 days
export const OVERDUE_FACTOR_MIN = 1;
export const OVERDUE_FACTOR_MAX = 100_000;
export const NAME_MAX_LENGTH = 120;
export const MAX_SUBSCRIBERS = 50;

export type AlertRuleField =
  | "name" | "trigger" | "kind" | "minDurationSeconds"
  | "minOverdueFactor" | "subscriberUserIds";

export type AlertRuleErrors = Partial<Record<AlertRuleField, string>>;

export function isAlertTrigger(value: unknown): value is AlertTrigger {
  return typeof value === "string" && (ALERT_TRIGGERS as string[]).includes(value);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AlertRuleDraft {
  name?: string;
  trigger?: unknown;
  kind?: unknown;
  minDurationSeconds?: number;
  minOverdueFactor?: number | null;
  subscriberUserIds?: string[];
}

/** Pure: field-level validation. Empty object means the rule is safe to store. */
export function validateAlertRule(draft: AlertRuleDraft): AlertRuleErrors {
  const errors: AlertRuleErrors = {};

  const name = (draft.name ?? "").trim();
  if (!name) errors.name = "Give the rule a name.";
  else if (name.length > NAME_MAX_LENGTH) errors.name = `Keep the name under ${NAME_MAX_LENGTH} characters.`;

  if (!isAlertTrigger(draft.trigger)) errors.trigger = "Choose what the rule watches for.";

  if (draft.kind !== null && draft.kind !== undefined && !isPolicyKind(draft.kind)) {
    errors.kind = "Unknown device kind.";
  }

  const duration = draft.minDurationSeconds;
  if (typeof duration !== "number" || !Number.isFinite(duration)) {
    errors.minDurationSeconds = "Enter a number of seconds.";
  } else if (!Number.isInteger(duration)) {
    errors.minDurationSeconds = "Use whole seconds.";
  } else if (duration < DURATION_MIN_S || duration > DURATION_MAX_S) {
    errors.minDurationSeconds = `Must be between ${DURATION_MIN_S}s and ${DURATION_MAX_S}s (30 days).`;
  }

  const factor = draft.minOverdueFactor;
  if (factor !== null && factor !== undefined) {
    if (typeof factor !== "number" || !Number.isFinite(factor)) {
      errors.minOverdueFactor = "Enter a multiplier or leave blank.";
    } else if (factor < OVERDUE_FACTOR_MIN || factor > OVERDUE_FACTOR_MAX) {
      errors.minOverdueFactor = `Must be between ${OVERDUE_FACTOR_MIN} and ${OVERDUE_FACTOR_MAX}.`;
    }
  }

  const subs = draft.subscriberUserIds;
  if (!Array.isArray(subs) || subs.length === 0) {
    errors.subscriberUserIds = "Add at least one operator to notify.";
  } else if (subs.length > MAX_SUBSCRIBERS) {
    errors.subscriberUserIds = `At most ${MAX_SUBSCRIBERS} operators per rule.`;
  } else if (subs.some((id) => typeof id !== "string" || !UUID_RE.test(id))) {
    errors.subscriberUserIds = "Operator ids must be valid user identifiers.";
  }

  return errors;
}

export function isAlertRuleValid(draft: AlertRuleDraft): boolean {
  return Object.keys(validateAlertRule(draft)).length === 0;
}

/** Pure: fold a stored row into a rule, or null when the row cannot be trusted. */
export function rowToRule(row: AlertRuleRow | null | undefined): AlertRule | null {
  if (!row?.id || !isAlertTrigger(row.trigger)) return null;
  const subscribers = (row.subscriber_user_ids ?? []).filter((s): s is string => typeof s === "string");
  const factor = row.min_overdue_factor === null || row.min_overdue_factor === undefined
    ? null
    : Number(row.min_overdue_factor);
  const rule: AlertRule = {
    id: row.id,
    name: row.name ?? "Untitled rule",
    enabled: row.enabled !== false,
    trigger: row.trigger,
    kind: isPolicyKind(row.kind) ? row.kind : null,
    minDurationSeconds: Number(row.min_duration_seconds ?? 0),
    minOverdueFactor: factor !== null && Number.isFinite(factor) ? factor : null,
    subscriberUserIds: subscribers,
  };
  if (!isAlertRuleValid({ ...rule })) return null;
  return rule;
}

export function rowsToRules(rows: AlertRuleRow[] | null | undefined): AlertRule[] {
  return (rows ?? []).map(rowToRule).filter((r): r is AlertRule => r !== null);
}

// ---------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------

export function dedupKeyFor(rule: AlertRule, device: Pick<DeviceRow, "id" | "last_seen_at">): string {
  return `device.alert:${rule.id}:${device.id}:${rule.trigger}:${device.last_seen_at ?? "_"}`;
}

/** Seconds of quiet at which a device enters the rung this trigger watches. */
export function entryThresholdSeconds(
  trigger: AlertTrigger,
  kind: PolicyKind,
  policies?: Partial<LivenessPolicyMap>,
): number {
  const policy = policyFor(kind === "unknown" ? null : kind, policies);
  const factor = trigger === "silent" ? policy.staleFactor : policy.idleFactor;
  return policy.expectedIntervalSeconds * factor;
}

export interface EvaluateOptions {
  policies?: Partial<LivenessPolicyMap>;
  now?: Date;
}

/**
 * Pure: which alerts a fleet owes right now under the given rules.
 *
 * Revoked devices are skipped — reliance on them was already withdrawn, so
 * their silence is expected rather than newsworthy. Never-seen devices are
 * skipped too: a device that never reported has no quiet spell to measure.
 */
export function planDeviceAlerts(
  devices: DeviceRow[],
  rules: AlertRule[],
  options: EvaluateOptions = {},
): PlannedAlert[] {
  const now = options.now ?? new Date();
  const policies = options.policies;
  const active = rules.filter((r) => r.enabled && r.subscriberUserIds.length > 0);
  if (!active.length) return [];

  const out: PlannedAlert[] = [];

  for (const device of devices) {
    if (device.status === "revoked") continue;
    const reading = deriveFreshness(device, now, policies as LivenessPolicyMap | undefined);
    if (reading.liveness === "never_seen" || reading.ageSeconds === null) continue;

    const kind: PolicyKind = isPolicyKind(device.kind) ? device.kind : "unknown";

    for (const rule of active) {
      if (rule.kind !== null && rule.kind !== kind) continue;
      if (reading.liveness !== TRIGGER_LIVENESS[rule.trigger]) continue;

      const thresholdSeconds = entryThresholdSeconds(rule.trigger, kind, policies);
      const dwellSeconds = Math.max(0, Math.round(reading.ageSeconds - thresholdSeconds));
      if (dwellSeconds < rule.minDurationSeconds) continue;

      if (rule.minOverdueFactor !== null) {
        if (reading.overdueFactor === null || reading.overdueFactor < rule.minOverdueFactor) continue;
      }

      out.push({
        ruleId: rule.id,
        ruleName: rule.name,
        trigger: rule.trigger,
        severity: TRIGGER_SEVERITY[rule.trigger],
        deviceId: device.id,
        deviceKey: device.device_id,
        deviceName: device.name ?? null,
        kind,
        liveness: reading.liveness,
        ageSeconds: reading.ageSeconds,
        dwellSeconds,
        thresholdSeconds: Math.round(thresholdSeconds),
        overdueFactor: reading.overdueFactor === null
          ? null
          : Math.round(reading.overdueFactor * 100) / 100,
        lastSeenAt: device.last_seen_at,
        subscriberUserIds: [...rule.subscriberUserIds],
        dedupKey: dedupKeyFor(rule, device),
      });
    }
  }

  return out;
}

/** Pure: map a planned alert onto the event spine's emission shape. */
export function alertToEvent(alert: PlannedAlert): AdminEmitEvent {
  return {
    name: "device.alert.raised",
    pillar: "operations",
    cellKind: "device",
    cellId: alert.deviceId,
    dedupKey: alert.dedupKey,
    payload: {
      rule_id: alert.ruleId,
      rule_name: alert.ruleName,
      trigger: alert.trigger,
      severity: alert.severity,
      device_id: alert.deviceKey,
      device_name: alert.deviceName,
      kind: alert.kind,
      liveness: alert.liveness,
      age_seconds: alert.ageSeconds,
      dwell_seconds: alert.dwellSeconds,
      threshold_seconds: alert.thresholdSeconds,
      overdue_factor: alert.overdueFactor,
      last_seen_at: alert.lastSeenAt,
      subscribers: alert.subscriberUserIds,
    },
  };
}

export function planDeviceAlertEvents(
  devices: DeviceRow[],
  rules: AlertRule[],
  options: EvaluateOptions = {},
): AdminEmitEvent[] {
  return planDeviceAlerts(devices, rules, options).map(alertToEvent);
}

/** Human summary of a rule's condition, for the console. */
export function describeRule(rule: AlertRule): string {
  const scope = rule.kind ? `${rule.kind} devices` : "any device";
  const verb = rule.trigger === "silent" ? "is silent" : "stays stale";
  const dwell = rule.minDurationSeconds > 0
    ? ` for more than ${formatSeconds(rule.minDurationSeconds)} past the threshold`
    : "";
  const factor = rule.minOverdueFactor !== null
    ? `, and is at least ${rule.minOverdueFactor}× overdue`
    : "";
  return `Notify when ${scope} ${verb}${dwell}${factor}.`;
}

export function formatSeconds(seconds: number): string {
  if (!Number.isFinite(seconds)) return "—";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3_600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86_400) return `${+(seconds / 3_600).toFixed(1)}h`;
  return `${+(seconds / 86_400).toFixed(1)}d`;
}
