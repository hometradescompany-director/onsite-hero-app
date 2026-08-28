/**
 * Dead-letter / failed-delivery projection — pure, redacted.
 *
 * Never exposes envelope bodies, credentials or raw response text beyond a
 * short, header-redacted diagnostic. Retry classification is re-derived from
 * the recorded status code so the admin view explains *why* a delivery stopped.
 */
import { classifyStatusCode, isReplayable, parseRetryAfterMs, type FailureClass, type OutboxStatus } from "./outbox-policy";

const REDACTED_HEADER = /(authorization|signature|secret|token|cookie|api[-_]?key)/i;
const MAX_DETAIL = 200;

export interface DeadLetterRowInput {
  id: string;
  event_type: string;
  status: string;
  attempt_count: number;
  max_attempts: number;
  next_attempt_at: string | null;
  delivered_at?: string | null;
  correlation_id: string;
  causation_id: string | null;
  last_status_code: number | null;
  last_error_category: string | null;
  last_error_detail: string | null;
  updated_at: string;
  response_headers?: Record<string, string> | null;
}

export interface DeadLetterView {
  id: string;
  eventType: string;
  status: OutboxStatus;
  attemptCount: number;
  maxAttempts: number;
  attemptsRemaining: number;
  nextAttemptAt: string | null;
  retryClassification: FailureClass | "exhausted" | "none";
  retryAfterSeconds: number | null;
  lastStatusCode: number | null;
  lastErrorCategory: string | null;
  diagnostic: string | null;
  responseHeaders: Record<string, string>;
  correlationId: string;
  causationId: string | null;
  replayable: boolean;
  updatedAt: string;
}

export function redactResponseHeaders(headers: Record<string, string> | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers ?? {})) {
    out[key.toLowerCase()] = REDACTED_HEADER.test(key) ? "[redacted]" : value;
  }
  return out;
}

export function classifyRow(row: DeadLetterRowInput): DeadLetterView["retryClassification"] {
  if (row.status === "dead_letter") return "exhausted";
  if (row.status === "delivered" || row.status === "refused") return "none";
  if (row.last_status_code === null) return row.status === "failed" ? "permanent" : "retryable";
  return classifyStatusCode(row.last_status_code);
}

export function projectDeadLetter(row: DeadLetterRowInput, now = new Date()): DeadLetterView {
  const headers = redactResponseHeaders(row.response_headers ?? null);
  const retryAfterMs = parseRetryAfterMs(headers["retry-after"] ?? null, now);
  const detail = row.last_error_detail ? row.last_error_detail.slice(0, MAX_DETAIL) : null;
  return {
    id: row.id,
    eventType: row.event_type,
    status: row.status as OutboxStatus,
    attemptCount: row.attempt_count,
    maxAttempts: row.max_attempts,
    attemptsRemaining: Math.max(0, row.max_attempts - row.attempt_count),
    nextAttemptAt: row.next_attempt_at,
    retryClassification: classifyRow(row),
    retryAfterSeconds: retryAfterMs === null ? null : Math.round(retryAfterMs / 1000),
    lastStatusCode: row.last_status_code,
    lastErrorCategory: row.last_error_category,
    diagnostic: detail,
    responseHeaders: headers,
    correlationId: row.correlation_id,
    causationId: row.causation_id,
    replayable: isReplayable(row.status as OutboxStatus),
    updatedAt: row.updated_at,
  };
}
