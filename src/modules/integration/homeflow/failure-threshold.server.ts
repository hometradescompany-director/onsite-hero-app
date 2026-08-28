/**
 * Threshold watch — queries recent outbox state, evaluates thresholds, and
 * delivers an operator alert at most once per code per window.
 *
 * The dedup record is written to `system_events` before delivery, so the unique
 * dedup key is the cross-worker lock: whichever worker lands the row owns the
 * notification for that window.
 */
import {
  alertDedupKey,
  evaluateFailureThresholds,
  readFailureThresholdConfig,
  type FailureRow,
  type FailureThresholdConfig,
  type ThresholdAlert,
  type WindowCounts,
} from "./failure-threshold";
import { deliverAlertPayload } from "@/modules/homeflow-sync/alert-delivery.server";

type Db = { from: (table: string) => any };

export interface ThresholdWatchOptions {
  db: Db;
  now?: Date;
  fetchImpl?: typeof fetch;
  config?: FailureThresholdConfig;
  /** Evaluate and record without notifying (used by the health surface). */
  dryRun?: boolean;
}

export interface ThresholdWatchSummary {
  config: FailureThresholdConfig;
  counts: WindowCounts;
  triggered: Array<{ code: string; severity: string; count: number; threshold: number }>;
  notified: Array<{ code: string; delivered: boolean; reason: string }>;
  suppressed: string[];
}

async function claimAlertWindow(db: Db, alert: ThresholdAlert, config: FailureThresholdConfig, now: Date) {
  const { error } = await db
    .from("system_events")
    .insert({
      name: "integration.homeflow.failure_threshold_exceeded",
      pillar: "intelligence",
      cell_kind: "integration_peer",
      cell_id: "homeflow",
      occurred_at: now.toISOString(),
      dedup_key: alertDedupKey(alert.code, config, now),
      payload: {
        alert_code: alert.code,
        severity: alert.severity,
        ...alert.context,
      },
    })
    .select("id")
    .maybeSingle();
  return !error;
}

export async function checkFailureThresholds(
  options: ThresholdWatchOptions,
): Promise<ThresholdWatchSummary> {
  const now = options.now ?? new Date();
  const config = options.config ?? readFailureThresholdConfig();
  const windowStart = new Date(now.getTime() - config.windowMinutes * 60_000).toISOString();

  const { data } = await options.db
    .from("integration_outbox")
    .select("status,updated_at,last_error_category")
    .in("status", ["failed", "dead_letter"])
    .gte("updated_at", windowStart)
    .limit(500);

  const { counts, alerts } = evaluateFailureThresholds((data ?? []) as FailureRow[], config, now);
  const summary: ThresholdWatchSummary = {
    config,
    counts,
    triggered: alerts.map((a) => ({
      code: a.code,
      severity: a.severity,
      count: a.context.count,
      threshold: a.context.threshold,
    })),
    notified: [],
    suppressed: [],
  };

  if (options.dryRun) return summary;

  for (const alert of alerts) {
    const claimed = await claimAlertWindow(options.db, alert, config, now);
    if (!claimed) {
      summary.suppressed.push(alert.code);
      continue;
    }
    const result = await deliverAlertPayload(
      {
        code: alert.code,
        severity: alert.severity,
        message: alert.message,
        at: alert.at,
        context: alert.context,
      },
      options.fetchImpl ?? fetch,
    );
    summary.notified.push({ code: alert.code, delivered: result.delivered, reason: result.reason });
  }

  return summary;
}
