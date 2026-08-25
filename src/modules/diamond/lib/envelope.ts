// Diamond — run envelopes. Rate, concurrency, time and volume budgets.
// Pure. The envelope is the agent's half of the mutual constraint: it cannot
// spend more of the target's resources than the operator declared.

import { DEFAULT_ENVELOPE, type EnvelopeState, type RunEnvelope } from "../types";

export function newEnvelopeState(nowMs = Date.now()): EnvelopeState {
  return { requestsIssued: 0, inFlight: 0, startedAtMs: nowMs, lastRequestAtMs: 0, aborted: false };
}

export function clampEnvelope(requested: Partial<RunEnvelope> | undefined): RunEnvelope {
  const d = DEFAULT_ENVELOPE;
  const n = (v: unknown, fallback: number, max: number) => {
    const num = Number(v);
    if (!Number.isFinite(num) || num <= 0) return fallback;
    return Math.min(Math.floor(num), max);
  };
  return {
    // A caller may ask for less than the default; never for more.
    maxRequests: n(requested?.maxRequests, d.maxRequests, d.maxRequests),
    maxConcurrency: n(requested?.maxConcurrency, d.maxConcurrency, d.maxConcurrency),
    minIntervalMs: Math.max(n(requested?.minIntervalMs, d.minIntervalMs, 10_000), d.minIntervalMs),
    maxDurationMs: n(requested?.maxDurationMs, d.maxDurationMs, d.maxDurationMs),
    maxResponseBytes: n(requested?.maxResponseBytes, d.maxResponseBytes, d.maxResponseBytes),
  };
}

export interface EnvelopeVerdict {
  ok: boolean;
  /** True when the whole run must stop, not just this request. */
  abort: boolean;
  reason: string;
  /** Milliseconds to wait before the next request is permissible. */
  waitMs: number;
}

export function checkEnvelope(
  envelope: RunEnvelope,
  state: EnvelopeState,
  cost = 1,
  nowMs = Date.now(),
): EnvelopeVerdict {
  if (state.aborted) {
    return { ok: false, abort: true, reason: state.abortReason ?? "Run aborted by kill control.", waitMs: 0 };
  }
  const elapsed = nowMs - state.startedAtMs;
  if (elapsed > envelope.maxDurationMs) {
    return {
      ok: false,
      abort: true,
      reason: `Time envelope exhausted after ${Math.round(elapsed / 1000)}s (limit ${Math.round(envelope.maxDurationMs / 1000)}s).`,
      waitMs: 0,
    };
  }
  if (state.requestsIssued + cost > envelope.maxRequests) {
    return {
      ok: false,
      abort: true,
      reason: `Request budget exhausted: ${state.requestsIssued}/${envelope.maxRequests} used, ${cost} more requested.`,
      waitMs: 0,
    };
  }
  if (state.inFlight >= envelope.maxConcurrency) {
    return { ok: false, abort: false, reason: `Concurrency limit ${envelope.maxConcurrency} reached.`, waitMs: envelope.minIntervalMs };
  }
  const since = state.lastRequestAtMs === 0 ? Infinity : nowMs - state.lastRequestAtMs;
  if (since < envelope.minIntervalMs) {
    const waitMs = envelope.minIntervalMs - since;
    return { ok: false, abort: false, reason: `Rate limit: ${waitMs}ms remaining before the next request.`, waitMs };
  }
  return { ok: true, abort: false, reason: "Within the declared envelope.", waitMs: 0 };
}

export function noteRequestStarted(state: EnvelopeState, nowMs = Date.now()): EnvelopeState {
  return { ...state, requestsIssued: state.requestsIssued + 1, inFlight: state.inFlight + 1, lastRequestAtMs: nowMs };
}

export function noteRequestFinished(state: EnvelopeState): EnvelopeState {
  return { ...state, inFlight: Math.max(0, state.inFlight - 1) };
}

export function abortRun(state: EnvelopeState, reason: string): EnvelopeState {
  return { ...state, aborted: true, abortReason: reason };
}
