// Decay subscription contract — how any module safely consumes
// `device.stale` / `device.silent` from the event spine.
//
// The spine gives at-least-once delivery: the sweep is idempotent at *emission*
// time (unique `dedup_key`), but a *consumer* can still see the same event
// twice — overlapping polls, a retried handler, a replayed cursor window.
// This module supplies the missing half: exactly-once *effect* at the consumer,
// plus bounded retry semantics.
//
// Everything here is pure. No storage, no clock ownership, no I/O — a caller
// passes in the events, the seen-set, and `now`; the module returns a plan.
// See SUBSCRIBING.md for the narrative contract.

export const DECAY_EVENTS = ["device.stale", "device.silent"] as const;
export type DecayEvent = (typeof DECAY_EVENTS)[number];

/** The minimum an event must expose for a subscriber to act on it safely. */
export interface DeliverableEvent {
  id: string;
  name: string;
  occurredAt: string;
  /** Emission-time idempotency key, stable across re-sweeps of one decay cycle. */
  dedupKey: string | null;
  deviceCellId: string | null;
}

/** Consumer-side identity of an event. Never fall back to `id` alone: a
 * replayed emission has a new row id but the same dedup key. */
export function idempotencyKeyOf(event: DeliverableEvent): string {
  return event.dedupKey ?? `event:${event.id}`;
}

// ---------------------------------------------------------------------------
// Dedupe
// ---------------------------------------------------------------------------

export interface DedupeResult<T extends DeliverableEvent> {
  /** Events the handler should run for, oldest-first (causal order). */
  deliver: T[];
  /** Events suppressed because their key was already processed. */
  duplicates: T[];
  /** The seen-set after this batch — persist it alongside the cursor. */
  seen: Set<string>;
}

/**
 * Pure: split a batch into "never handled" and "already handled".
 * Duplicates *within* the batch are collapsed too — the first occurrence wins.
 */
export function dedupeEvents<T extends DeliverableEvent>(
  events: T[],
  alreadySeen: Iterable<string> = [],
): DedupeResult<T> {
  const seen = new Set<string>(alreadySeen);
  const deliver: T[] = [];
  const duplicates: T[] = [];

  const ordered = [...events].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  for (const event of ordered) {
    const key = idempotencyKeyOf(event);
    if (seen.has(key)) {
      duplicates.push(event);
      continue;
    }
    seen.add(key);
    deliver.push(event);
  }

  return { deliver, duplicates, seen };
}

/**
 * Pure: bound the seen-set so a long-lived subscriber cannot grow forever.
 * Keys are evicted oldest-first by insertion order, which matches the
 * occurred_at ordering `dedupeEvents` inserts them in.
 */
export function trimSeen(seen: Iterable<string>, max = 5_000): Set<string> {
  const keys = [...seen];
  return new Set(keys.length <= max ? keys : keys.slice(keys.length - max));
}

// ---------------------------------------------------------------------------
// Cursor
// ---------------------------------------------------------------------------

/**
 * Pure: the next poll window start. We deliberately rewind by `overlapSeconds`
 * because `occurred_at` is not strictly monotonic across concurrent writers —
 * a slightly late insert would otherwise be skipped forever. The overlap is
 * safe precisely because dedupe runs on every batch.
 */
export function advanceCursor(
  previous: string | null,
  events: Pick<DeliverableEvent, "occurredAt">[],
  overlapSeconds = 30,
): string | null {
  const newest = events.reduce<string | null>(
    (max, e) => (max === null || e.occurredAt > max ? e.occurredAt : max),
    null,
  );
  const candidate = newest ?? previous;
  if (!candidate) return previous;
  const t = Date.parse(candidate);
  if (Number.isNaN(t)) return previous;
  return new Date(t - overlapSeconds * 1000).toISOString();
}

// ---------------------------------------------------------------------------
// Retry
// ---------------------------------------------------------------------------

export interface RetryPolicy {
  /** Total attempts including the first. */
  maxAttempts: number;
  /** Delay before attempt 2, in ms. Doubles each attempt. */
  baseDelayMs: number;
  /** Ceiling for any single delay, in ms. */
  maxDelayMs: number;
  /** 0–1: proportion of the delay randomised, to avoid thundering herds. */
  jitterRatio: number;
}

export const DEFAULT_RETRY: RetryPolicy = {
  maxAttempts: 5,
  baseDelayMs: 1_000,
  maxDelayMs: 60_000,
  jitterRatio: 0.2,
};

/**
 * Pure: delay before `attempt` (1-based; attempt 1 is immediate).
 * `random` is injected so the schedule is testable.
 */
export function retryDelayMs(
  attempt: number,
  policy: RetryPolicy = DEFAULT_RETRY,
  random: () => number = Math.random,
): number {
  if (attempt <= 1) return 0;
  const exponential = policy.baseDelayMs * 2 ** (attempt - 2);
  const capped = Math.min(exponential, policy.maxDelayMs);
  const jitter = capped * policy.jitterRatio * (random() * 2 - 1);
  return Math.max(0, Math.round(capped + jitter));
}

/** Failures worth retrying. Anything else is a contract error — retrying it
 * only burns budget and delays the poison-pill signal. */
export function isRetryable(error: unknown): boolean {
  if (error instanceof Error) {
    const m = error.message.toLowerCase();
    if (m.includes("forbidden") || m.includes("unauthorized")) return false;
    if (m.includes("invalid") || m.includes("validation")) return false;
    if (m.includes("not found")) return false;
    return true;
  }
  return true;
}

export type DeliveryOutcome = "handled" | "duplicate" | "retrying" | "exhausted" | "rejected";

export interface DeliveryAttempt {
  key: string;
  attempt: number;
  outcome: DeliveryOutcome;
  delayMs: number;
  error?: string;
}

/**
 * Pure: decide what happens after a failed handler run.
 * `exhausted` and `rejected` both mean "stop and surface to a human" — the
 * event must NOT be marked seen, so a later replay can still deliver it.
 */
export function planRetry(
  key: string,
  attempt: number,
  error: unknown,
  policy: RetryPolicy = DEFAULT_RETRY,
  random: () => number = Math.random,
): DeliveryAttempt {
  const message = error instanceof Error ? error.message : String(error);
  if (!isRetryable(error)) {
    return { key, attempt, outcome: "rejected", delayMs: 0, error: message };
  }
  if (attempt >= policy.maxAttempts) {
    return { key, attempt, outcome: "exhausted", delayMs: 0, error: message };
  }
  return {
    key,
    attempt,
    outcome: "retrying",
    delayMs: retryDelayMs(attempt + 1, policy, random),
    error: message,
  };
}

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------

export interface ConsumeOptions<T extends DeliverableEvent> {
  events: T[];
  /** Keys this subscriber has already applied. */
  seen?: Iterable<string>;
  handler: (event: T) => Promise<void> | void;
  policy?: RetryPolicy;
  /** Injected so tests do not actually wait. */
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  /** Cap on the seen-set carried forward. */
  maxSeen?: number;
}

export interface ConsumeReport<T extends DeliverableEvent> {
  handled: T[];
  duplicates: T[];
  /** Events that exhausted retries or were rejected — needs a human. */
  failed: Array<{ event: T; attempts: DeliveryAttempt[] }>;
  attempts: DeliveryAttempt[];
  /** Seen-set to persist. Only *successfully handled* keys are added. */
  seen: Set<string>;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Reference consumer loop. Deduped, ordered oldest-first, retried with
 * exponential backoff, and fail-open on the seen-set: a key is only recorded
 * once its handler has actually succeeded, so a crash mid-batch replays
 * rather than silently drops.
 */
export async function consumeDecayEvents<T extends DeliverableEvent>(
  options: ConsumeOptions<T>,
): Promise<ConsumeReport<T>> {
  const {
    events, seen: previouslySeen = [], handler,
    policy = DEFAULT_RETRY, sleep = defaultSleep, random = Math.random,
    maxSeen = 5_000,
  } = options;

  // Dedupe against the *persisted* set only; the batch's own collapsing is
  // handled by dedupeEvents, and we rebuild the durable set from successes.
  const durable = new Set<string>(previouslySeen);
  const { deliver, duplicates } = dedupeEvents(events, durable);

  const handled: T[] = [];
  const failed: ConsumeReport<T>["failed"] = [];
  const attempts: DeliveryAttempt[] = [];

  for (const event of deliver) {
    const key = idempotencyKeyOf(event);
    const eventAttempts: DeliveryAttempt[] = [];

    for (let attempt = 1; attempt <= policy.maxAttempts; attempt++) {
      try {
        await handler(event);
        const ok: DeliveryAttempt = { key, attempt, outcome: "handled", delayMs: 0 };
        eventAttempts.push(ok);
        attempts.push(ok);
        durable.add(key);
        handled.push(event);
        break;
      } catch (error) {
        const plan = planRetry(key, attempt, error, policy, random);
        eventAttempts.push(plan);
        attempts.push(plan);
        if (plan.outcome === "retrying") {
          if (plan.delayMs > 0) await sleep(plan.delayMs);
          continue;
        }
        failed.push({ event, attempts: eventAttempts });
        break;
      }
    }
  }

  return {
    handled,
    duplicates,
    failed,
    attempts,
    seen: trimSeen(durable, maxSeen),
  };
}
