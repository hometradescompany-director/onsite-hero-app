/**
 * Delivery failure thresholds.
 *
 * Pure evaluation over outbox rows: how many deliveries dead-lettered, and how
 * many are blocked (permanently failed or dead-lettered), within a rolling
 * window. Crossing a configured threshold produces a SyncAlert-shaped alert.
 * Nothing here performs I/O, reads a secret, or touches envelope payloads.
 */

export interface FailureThresholdConfig {
  /** Rolling observation window, in minutes. */
  windowMinutes: number;
  /** Dead-lettered deliveries in the window that trigger a critical alert. */
  deadLetterThreshold: number;
  /** Blocked deliveries (failed + dead_letter) that trigger a warning. */
  blockedThreshold: number;
  /** Whether thresholds came from configuration or from the defaults. */
  configured: boolean;
}

export const FAILURE_THRESHOLD_DEFAULTS = {
  windowMinutes: 60,
  deadLetterThreshold: 3,
  blockedThreshold: 10,
} as const;

export const ALERT_CODE_DEAD_LETTER = "integration.homeflow.dead_letter_threshold_exceeded";
export const ALERT_CODE_BLOCKED = "integration.homeflow.blocked_delivery_threshold_exceeded";

function positiveInt(raw: string | undefined, fallback: number): { value: number; provided: boolean } {
  const parsed = Number(raw);
  if (raw !== undefined && Number.isFinite(parsed) && parsed > 0) {
    return { value: Math.floor(parsed), provided: true };
  }
  return { value: fallback, provided: false };
}

/** Env is read inside the function, never at module scope. */
export function readFailureThresholdConfig(): FailureThresholdConfig {
  const windowMinutes = positiveInt(
    process.env["HOMEFLOW_FAILURE_ALERT_WINDOW_MINUTES"],
    FAILURE_THRESHOLD_DEFAULTS.windowMinutes,
  );
  const deadLetter = positiveInt(
    process.env["HOMEFLOW_DEAD_LETTER_ALERT_THRESHOLD"],
    FAILURE_THRESHOLD_DEFAULTS.deadLetterThreshold,
  );
  const blocked = positiveInt(
    process.env["HOMEFLOW_BLOCKED_DELIVERY_ALERT_THRESHOLD"],
    FAILURE_THRESHOLD_DEFAULTS.blockedThreshold,
  );
  return {
    windowMinutes: windowMinutes.value,
    deadLetterThreshold: deadLetter.value,
    blockedThreshold: blocked.value,
    configured: windowMinutes.provided || deadLetter.provided || blocked.provided,
  };
}

export interface FailureRow {
  status: string;
  updated_at: string | null;
  last_error_category?: string | null;
}

export interface ThresholdAlert {
  code: typeof ALERT_CODE_DEAD_LETTER | typeof ALERT_CODE_BLOCKED;
  severity: "warning" | "critical";
  message: string;
  at: string;
  context: {
    count: number;
    threshold: number;
    window_minutes: number;
    window_started_at: string;
    top_error_category: string | null;
  };
}

export interface WindowCounts {
  windowStartedAt: string;
  deadLettered: number;
  blocked: number;
  topErrorCategory: string | null;
}

export function countFailuresInWindow(
  rows: FailureRow[],
  config: FailureThresholdConfig,
  now: Date,
): WindowCounts {
  const windowStart = new Date(now.getTime() - config.windowMinutes * 60_000);
  const inWindow = rows.filter((row) => {
    if (!row.updated_at) return false;
    const at = Date.parse(row.updated_at);
    return Number.isFinite(at) && at >= windowStart.getTime() && at <= now.getTime();
  });

  const deadLettered = inWindow.filter((r) => r.status === "dead_letter").length;
  const blocked = inWindow.filter((r) => r.status === "dead_letter" || r.status === "failed").length;

  const tally = new Map<string, number>();
  for (const row of inWindow) {
    const category = row.last_error_category;
    if (!category) continue;
    tally.set(category, (tally.get(category) ?? 0) + 1);
  }
  const topErrorCategory =
    [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  return { windowStartedAt: windowStart.toISOString(), deadLettered, blocked, topErrorCategory };
}

/** Alerts for every threshold crossed. Empty when the bridge is healthy. */
export function evaluateFailureThresholds(
  rows: FailureRow[],
  config: FailureThresholdConfig,
  now: Date,
): { counts: WindowCounts; alerts: ThresholdAlert[] } {
  const counts = countFailuresInWindow(rows, config, now);
  const at = now.toISOString();
  const alerts: ThresholdAlert[] = [];

  if (counts.deadLettered >= config.deadLetterThreshold) {
    alerts.push({
      code: ALERT_CODE_DEAD_LETTER,
      severity: "critical",
      message: `${counts.deadLettered} HomeFlow deliveries dead-lettered in the last ${config.windowMinutes} minutes (threshold ${config.deadLetterThreshold}).`,
      at,
      context: {
        count: counts.deadLettered,
        threshold: config.deadLetterThreshold,
        window_minutes: config.windowMinutes,
        window_started_at: counts.windowStartedAt,
        top_error_category: counts.topErrorCategory,
      },
    });
  }

  if (counts.blocked >= config.blockedThreshold) {
    alerts.push({
      code: ALERT_CODE_BLOCKED,
      severity: "warning",
      message: `${counts.blocked} HomeFlow deliveries are blocked in the last ${config.windowMinutes} minutes (threshold ${config.blockedThreshold}).`,
      at,
      context: {
        count: counts.blocked,
        threshold: config.blockedThreshold,
        window_minutes: config.windowMinutes,
        window_started_at: counts.windowStartedAt,
        top_error_category: counts.topErrorCategory,
      },
    });
  }

  return { counts, alerts };
}

/**
 * One alert per code per window: the ledger dedup key buckets on the window,
 * so a flapping bridge cannot spam the operator across stateless workers.
 */
export function alertDedupKey(code: string, config: FailureThresholdConfig, now: Date): string {
  const bucket = Math.floor(now.getTime() / (config.windowMinutes * 60_000));
  return `integration.alert:${code}:${bucket}`;
}
