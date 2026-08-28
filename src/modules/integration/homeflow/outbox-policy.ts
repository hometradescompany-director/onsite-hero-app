/**
 * Outbox delivery policy — pure. Retry classification, bounded exponential
 * backoff with jitter, Retry-After honouring, and dead-letter transition.
 */

export const DEFAULT_MAX_ATTEMPTS = 8;
export const BASE_BACKOFF_MS = 15_000;
export const MAX_BACKOFF_MS = 6 * 60 * 60 * 1000; // 6 hours

export type FailureClass = "retryable" | "permanent";

export type OutboxStatus = "pending" | "delivering" | "delivered" | "failed" | "dead_letter" | "refused";

export function classifyStatusCode(status: number): FailureClass {
  if (status === 408 || status === 425 || status === 429) return "retryable";
  if (status >= 500) return "retryable";
  return "permanent";
}

export function classifyTransportError(): FailureClass {
  // Network/timeout failures never prove the receiver rejected the event.
  return "retryable";
}

/** Retry-After may be seconds or an HTTP-date. Unparseable values are ignored. */
export function parseRetryAfterMs(value: string | null | undefined, now = new Date()): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Math.min(Number(trimmed) * 1000, MAX_BACKOFF_MS);
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) return null;
  const delta = at - now.getTime();
  return delta > 0 ? Math.min(delta, MAX_BACKOFF_MS) : 0;
}

/** Deterministic when `random` is supplied; jitter is full-range on the delta. */
export function backoffMs(attempt: number, random: () => number = Math.random): number {
  const exponential = Math.min(BASE_BACKOFF_MS * 2 ** Math.max(0, attempt - 1), MAX_BACKOFF_MS);
  const jitter = exponential * 0.25 * (random() * 2 - 1);
  return Math.max(1_000, Math.round(exponential + jitter));
}

export interface AttemptOutcomeInput {
  failureClass: FailureClass;
  attemptCount: number;
  maxAttempts?: number;
  retryAfterMs?: number | null;
  now?: Date;
  random?: () => number;
}

export interface AttemptOutcome {
  status: OutboxStatus;
  nextAttemptAt: string | null;
  delayMs: number | null;
}

export function nextAttemptPlan(input: AttemptOutcomeInput): AttemptOutcome {
  const now = input.now ?? new Date();
  const max = input.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;

  if (input.failureClass === "permanent") {
    return { status: "failed", nextAttemptAt: null, delayMs: null };
  }
  if (input.attemptCount >= max) {
    return { status: "dead_letter", nextAttemptAt: null, delayMs: null };
  }
  const delay =
    input.retryAfterMs !== null && input.retryAfterMs !== undefined
      ? Math.min(Math.max(input.retryAfterMs, 1_000), MAX_BACKOFF_MS)
      : backoffMs(input.attemptCount, input.random);
  return {
    status: "pending",
    nextAttemptAt: new Date(now.getTime() + delay).toISOString(),
    delayMs: delay,
  };
}

export function isReplayable(status: OutboxStatus): boolean {
  return status === "failed" || status === "dead_letter";
}

/** Lease window for a claimed delivery; a crashed worker's claim expires. */
export const CLAIM_LEASE_MS = 60_000;

export function claimExpired(claimedAt: string | null, now = new Date()): boolean {
  if (!claimedAt) return true;
  return now.getTime() - Date.parse(claimedAt) > CLAIM_LEASE_MS;
}
