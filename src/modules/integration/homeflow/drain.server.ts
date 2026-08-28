/**
 * Outbound drain — claim, sign, deliver, record.
 *
 * Concurrency safety: a row is claimed with a conditional update on its own
 * status/attempt_count, so only one worker ever owns a given attempt.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { readOutboundEndpoint, readOutboundSecret, readReplayToleranceSeconds } from "./config";
import {
  HEADER_DELIVERY_ID,
  HEADER_EVENT_TYPE,
  HEADER_SIGNATURE,
  HEADER_SIGNATURE_VERSION,
  HEADER_TIMESTAMP,
  SIGNATURE_VERSION,
  redactHeaders,
  signatureHeaderValue,
} from "./signature";
import {
  claimExpired,
  classifyStatusCode,
  classifyTransportError,
  isReplayable,
  nextAttemptPlan,
  parseRetryAfterMs,
} from "./outbox-policy";

type Db = SupabaseClient | { from: (table: string) => any };

export interface OutboxRow {
  id: string;
  delivery_id: string;
  event_type: string;
  envelope: Record<string, unknown>;
  status: string;
  attempt_count: number;
  max_attempts: number;
  claimed_at: string | null;
}

export interface DrainOptions {
  db: Db;
  limit?: number;
  workerId?: string;
  now?: Date;
  random?: () => number;
  fetchImpl?: typeof fetch;
  triggeredBy?: "scheduler" | "replay";
  replayIds?: string[];
}

export interface DrainSummary {
  claimed: number;
  delivered: number;
  retrying: number;
  failed: number;
  deadLettered: number;
  skipped: string[];
}

async function claim(db: Db, row: OutboxRow, workerId: string, now: Date, allowed: string[]): Promise<boolean> {
  const claimed = await (db as any)
    .from("integration_outbox")
    .update({ status: "delivering", claimed_at: now.toISOString(), claimed_by: workerId, updated_at: now.toISOString() })
    .eq("id", row.id)
    .eq("attempt_count", row.attempt_count)
    .in("status", allowed)
    .select("id")
    .maybeSingle();
  return Boolean(claimed?.data);
}

export async function drainOutbox(options: DrainOptions): Promise<DrainSummary> {
  const db = options.db;
  const now = options.now ?? new Date();
  const workerId = options.workerId ?? `worker-${crypto.randomUUID().slice(0, 8)}`;
  const doFetch = options.fetchImpl ?? fetch;
  const triggeredBy = options.triggeredBy ?? "scheduler";
  const summary: DrainSummary = { claimed: 0, delivered: 0, retrying: 0, failed: 0, deadLettered: 0, skipped: [] };

  const endpoint = readOutboundEndpoint();
  const secret = readOutboundSecret();
  if (!endpoint.url) {
    summary.skipped.push("endpoint_not_configured");
    return summary;
  }
  if (!secret) {
    summary.skipped.push("outbound_secret_not_configured");
    return summary;
  }

  let query = (db as any).from("integration_outbox").select("*");
  if (options.replayIds?.length) {
    query = query.in("id", options.replayIds);
  } else {
    query = query
      .in("status", ["pending", "delivering"])
      .lte("next_attempt_at", now.toISOString())
      .order("next_attempt_at", { ascending: true })
      .limit(options.limit ?? 20);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);

  for (const row of (data ?? []) as OutboxRow[]) {
    if (row.status === "delivered") continue;
    if (options.replayIds?.length && !isReplayable(row.status as any) && row.status !== "pending") continue;
    // A live claim by another worker is left alone until its lease expires.
    if (row.status === "delivering" && !claimExpired(row.claimed_at, now)) continue;
    const claimable = options.replayIds?.length
      ? ["pending", "delivering", "failed", "dead_letter"]
      : ["pending", "delivering"];
    if (!(await claim(db, row, workerId, now, claimable))) continue;

    summary.claimed += 1;
    const attemptNumber = row.attempt_count + 1;
    const body = JSON.stringify(row.envelope);
    const timestamp = String(Math.floor(now.getTime() / 1000));
    const signature = await signatureHeaderValue(secret, timestamp, row.delivery_id, body);
    const started = Date.now();

    let statusCode: number | null = null;
    let outcome: "delivered" | "retryable" | "permanent" = "permanent";
    let errorCategory: string | null = null;
    let errorDetail: string | null = null;
    let responseHeaders: Record<string, string> = {};
    let retryAfterMs: number | null = null;

    try {
      const response = await doFetch(endpoint.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [HEADER_DELIVERY_ID]: row.delivery_id,
          [HEADER_TIMESTAMP]: timestamp,
          [HEADER_EVENT_TYPE]: row.event_type,
          [HEADER_SIGNATURE_VERSION]: SIGNATURE_VERSION,
          [HEADER_SIGNATURE]: signature,
        },
        body,
      });
      statusCode = response.status;
      responseHeaders = redactHeaders(Object.fromEntries((response.headers as any) ?? []));
      if (response.ok) {
        outcome = "delivered";
      } else {
        const failureClass = classifyStatusCode(response.status);
        outcome = failureClass;
        errorCategory = `http_${response.status}`;
        retryAfterMs = parseRetryAfterMs(response.headers.get("retry-after"), now);
        errorDetail = `receiver responded ${response.status}`;
      }
    } catch (err) {
      outcome = classifyTransportError();
      errorCategory = "transport_error";
      errorDetail = err instanceof Error ? err.message.slice(0, 400) : "unknown transport error";
    }

    const durationMs = Date.now() - started;
    let nextStatus: string;
    let nextAttemptAt: string | null = null;

    if (outcome === "delivered") {
      nextStatus = "delivered";
      summary.delivered += 1;
    } else {
      const plan = nextAttemptPlan({
        failureClass: outcome,
        attemptCount: attemptNumber,
        maxAttempts: row.max_attempts,
        retryAfterMs,
        now,
        ...(options.random ? { random: options.random } : {}),
      });
      nextStatus = plan.status;
      nextAttemptAt = plan.nextAttemptAt;
      if (plan.status === "pending") summary.retrying += 1;
      else if (plan.status === "dead_letter") summary.deadLettered += 1;
      else summary.failed += 1;
    }

    await (db as any)
      .from("integration_outbox")
      .update({
        status: nextStatus,
        attempt_count: attemptNumber,
        claimed_at: null,
        claimed_by: null,
        last_status_code: statusCode,
        last_error_category: errorCategory,
        last_error_detail: errorDetail,
        next_attempt_at: nextAttemptAt ?? now.toISOString(),
        delivered_at: outcome === "delivered" ? now.toISOString() : null,
        updated_at: now.toISOString(),
      })
      .eq("id", row.id);

    await (db as any).from("integration_outbox_attempts").insert({
      outbox_id: row.id,
      attempt_number: attemptNumber,
      status_code: statusCode,
      duration_ms: durationMs,
      outcome,
      error_category: errorCategory,
      error_detail: errorDetail,
      response_headers: responseHeaders,
      triggered_by: triggeredBy,
      replay_of: triggeredBy === "replay" ? row.id : null,
    });
  }

  return summary;
}

export function replayToleranceSeconds(): number {
  return readReplayToleranceSeconds();
}
