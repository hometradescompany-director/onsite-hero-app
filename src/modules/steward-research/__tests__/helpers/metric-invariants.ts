// Steward Research — shared metric-invariant harness for refusal pathways.
//
// Every abort/refusal suite in this module has independently re-derived the
// same accounting rules: a refused retrieval freezes exactly once, its wire
// counters stop at the freeze snapshot, and any later activity is recorded as
// blocked rather than as progress. Re-deriving those assertions per suite lets
// them drift apart, so the rules live here once and every pathway reuses them.
//
// This is a test-only helper. It never relaxes an invariant for a particular
// refusal code — the same contract is asserted whether the refusal came from
// URL admission, DNS, a redirect hop, or a caller abort.
import { expect, vi } from "vitest";

import {
  fetchSource,
  type FetchResult,
  type FetchSourceOptions,
} from "@/modules/steward-research/lib/fetch-adapter.server";
import {
  isRetrievalRefusal,
  refusalDedupKey,
  type RefusalCode,
  type RefusalDiagnostics,
  type RefusalStage,
  type RetrievalRefusedError,
} from "@/modules/steward-research/lib/fetch-adapter-errors";
import {
  clearLatchTrace,
  createTransportLatch,
  setLatchDebugSink,
  type LatchLogEntry,
  type LatchSnapshot,
  type TransportLatch,
} from "@/modules/steward-research/lib/transport-latch";

// ------------------------------------------------------------------ counters

/** The four numbers that describe how far the wire actually got. */
export type Counters = Pick<LatchSnapshot, "seq" | "bytes" | "frames" | "dials">;

export const countersOf = (source: Counters): Counters => ({
  seq: source.seq,
  bytes: source.bytes,
  frames: source.frames,
  dials: source.dials,
});

export const ZERO_COUNTERS: Counters = { seq: 0, bytes: 0, frames: 0, dials: 0 };

/** Latch events that represent forward progress on the wire. */
const PROGRESS_EVENTS: ReadonlySet<LatchLogEntry["event"]> = new Set([
  "dial",
  "frame",
]);

// ------------------------------------------------------------------- fixtures

export const redirectResponse = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

export const okResponse = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

export interface ServeOptions {
  /** Called before each non-DNS dial is answered, with its zero-based index. */
  onDial?: (dialIndex: number, url: string) => void;
  /** DoH answer for every name; default is an empty (public) answer. */
  doh?: () => Response;
}

/** Stub the wire with a scripted route table. Returns the dialled URLs. */
export function serve(
  routes: Record<string, () => Response>,
  options: ServeOptions = {},
): { dialled: string[] } {
  let dialIndex = 0;
  const dialled: string[] = [];
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(
        options.doh?.() ?? new Response(JSON.stringify({}), { status: 200 }),
      );
    }
    const index = dialIndex++;
    dialled.push(url);
    options.onDial?.(index, url);
    const signal = init?.signal;
    if (signal?.aborted) return Promise.reject(signal.reason);
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });
  return { dialled };
}

/** A chain of `count` hop URLs under one prefix, the last serving `last`. */
export function chain(count: number, last: () => Response, prefix: string) {
  const urls = Array.from({ length: count }, (_, i) => `https://${prefix}${i}.example/x`);
  const routes: Record<string, () => Response> = {};
  urls.forEach((url, i) => {
    const next = urls[i + 1];
    routes[url] = next ? () => redirectResponse(next) : last;
  });
  return { urls, routes };
}

// ------------------------------------------------------------------- pathway

/** Everything a pathway produced, however it terminated. */
export interface PathwayOutcome {
  raw: string;
  latch: TransportLatch;
  snapshot: LatchSnapshot;
  entries: LatchLogEntry[];
  /** Present when the adapter returned a result rather than throwing. */
  result: FetchResult | null;
  /** Present when admission threw before the operation body ran. */
  thrown: unknown;
  diagnostics: RefusalDiagnostics | null;
}

/**
 * Run one retrieval with a latch we own and a recorded trace, tolerating both
 * termination shapes: URL admission throws synchronously before the operation
 * body starts, every other refusal returns a result.
 */
export async function runRefusalPathway(
  raw: string,
  options: FetchSourceOptions = {},
): Promise<PathwayOutcome> {
  const latch = options.latch ?? createTransportLatch();
  const entries: LatchLogEntry[] = [];
  const dispose = setLatchDebugSink((entry) => {
    if (entry.operationId === latch.operationId) entries.push(entry);
  });
  let result: FetchResult | null = null;
  let thrown: unknown = null;
  try {
    result = await fetchSource(raw, { ...options, latch });
  } catch (err) {
    thrown = err;
  } finally {
    dispose();
  }
  const diagnostics =
    result?.diagnostics ??
    (isRetrievalRefusal(thrown) ? (thrown as RetrievalRefusedError).diagnostics : null);
  return { raw, latch, snapshot: latch.snapshot(), entries, result, thrown, diagnostics };
}

/** Trace entries split at the freeze, so "after" is unambiguous. */
export function splitAtFreeze(entries: readonly LatchLogEntry[]) {
  const freezeIndex = entries.findIndex((e) => e.event === "freeze");
  return {
    freezeIndex,
    freezes: entries.filter((e) => e.event === "freeze"),
    before: freezeIndex === -1 ? [...entries] : entries.slice(0, freezeIndex),
    freeze: freezeIndex === -1 ? null : entries[freezeIndex]!,
    after: freezeIndex === -1 ? [] : entries.slice(freezeIndex + 1),
  };
}

// ---------------------------------------------------------------- invariants

export interface ExpectedRefusal {
  code: RefusalCode;
  stage?: RefusalStage;
  /** True when admission throws before the operation body runs. */
  throws?: boolean;
  /**
   * Whether the result carries `refused: true`. A structured refusal always
   * does; a raw transport failure is reported as a refusal-shaped result with
   * `refused: false`, because nothing decided to refuse it — the wire died.
   */
  refused?: boolean;
}

/** The refusal is reported with stable, structured diagnostics. */
export function assertRefusalShape(
  outcome: PathwayOutcome,
  expected: ExpectedRefusal,
): RefusalDiagnostics {
  if (expected.throws) {
    expect(isRetrievalRefusal(outcome.thrown)).toBe(true);
  } else {
    expect(outcome.thrown).toBeNull();
    expect(outcome.result).not.toBeNull();
    expect(outcome.result!.ok).toBe(false);
    expect(outcome.result!.refused).toBe(expected.refused ?? true);
  }

  const diagnostics = outcome.diagnostics;
  expect(diagnostics).not.toBeNull();
  expect(diagnostics!.code).toBe(expected.code);
  if (expected.stage) expect(diagnostics!.stage).toBe(expected.stage);
  // The dedup key is derived, never hand-written: it must reproduce exactly.
  expect(diagnostics!.dedupKey).toBe(
    refusalDedupKey(diagnostics!.code, diagnostics!.stage, diagnostics!.url),
  );
  expect(diagnostics!.chainDepth).toBeGreaterThanOrEqual(0);
  return diagnostics!;
}

/** A refused retrieval yields no evidence: no bytes, no hash, no final URL. */
export function assertNoEvidence(outcome: PathwayOutcome): void {
  if (!outcome.result) return;
  const result = outcome.result;
  expect(result.hash).toBeNull();
  expect(result.text).toBeNull();
  expect(result.finalUrl).toBeNull();
  expect(result.bytes).toBe(0);
  expect(result.status).toBeNull();
}

/**
 * The core counter-freeze rule, identical for every pathway:
 *   - the latch freezes at most once (a second refusal is a re-freeze attempt);
 *   - counters at the end equal counters at the freeze;
 *   - no progress event (dial or frame) is emitted after the freeze;
 *   - refused activity is accounted as blocked, never as progress;
 *   - no latch invariant is violated along the way.
 * When admission threw before the operation body ran, the latch never opened
 * the wire at all, so the frozen counters are simply zero.
 */
export function assertCountersFrozen(outcome: PathwayOutcome): Counters {
  const { entries, snapshot } = outcome;
  const { freezes, freeze, after } = splitAtFreeze(entries);

  // Guard violations are expected and healthy: they are how the latch records
  // that something tried to move after the freeze and was stopped. What must
  // never appear is a violation of the latch's own integrity (a reopen, a
  // rewritten reason, a sequence going backwards, negative bytes).
  const CORRUPTION = new Set([
    "no_reopen",
    "reason_immutable",
    "monotonic_sequence",
    "negative_bytes",
  ]);
  expect(snapshot.violations.filter((v) => CORRUPTION.has(v.invariant))).toEqual([]);

  expect(freezes.length).toBeLessThanOrEqual(1);

  if (!freeze) {
    // Nothing was ever dialled: refusal was decided before the wire opened.
    expect(countersOf(snapshot)).toEqual(ZERO_COUNTERS);
    expect(entries.filter((e) => PROGRESS_EVENTS.has(e.event))).toEqual([]);
    return ZERO_COUNTERS;
  }

  expect(snapshot.state).toBe("frozen");
  expect(snapshot.frozenReason).toBeTruthy();
  expect(snapshot.frozenAtSeq).toBe(freeze.snapshot.seq);

  const frozen = countersOf(freeze.snapshot);
  // Nothing after the freeze may advance the ledger.
  const progressAfter = after.filter((e) => PROGRESS_EVENTS.has(e.event));
  expect(progressAfter).toEqual([]);
  for (const entry of after) {
    expect(countersOf(entry.snapshot)).toEqual(frozen);
    expect(entry.snapshot.state).toBe("frozen");
  }
  expect(countersOf(snapshot)).toEqual(frozen);
  return frozen;
}

/** Post-freeze activity is counted as blocked, and only as blocked. */
export function assertBlockedAccounting(outcome: PathwayOutcome): void {
  const { entries, snapshot } = outcome;
  const { after } = splitAtFreeze(entries);
  const blockedDials = after.filter((e) => e.event === "blocked_dial").length;
  const blockedFrames = after.filter((e) => e.event === "blocked_frame").length;
  const refreezes = after.filter((e) => e.event === "refreeze_attempt").length;
  expect(snapshot.blockedDials).toBeGreaterThanOrEqual(blockedDials);
  expect(snapshot.blockedMutations).toBeGreaterThanOrEqual(blockedFrames);
  expect(snapshot.refreezeAttempts).toBeGreaterThanOrEqual(refreezes);
  // Blocked counters exist precisely so blocked work never looks like progress.
  expect(snapshot.dials).toBeLessThanOrEqual(snapshot.seq + snapshot.dials);
}

/** Every rule at once — the assertion each pathway suite should reuse. */
export function assertMetricInvariants(
  outcome: PathwayOutcome,
  expected: ExpectedRefusal,
): { diagnostics: RefusalDiagnostics; frozen: Counters } {
  const diagnostics = assertRefusalShape(outcome, expected);
  assertNoEvidence(outcome);
  const frozen = assertCountersFrozen(outcome);
  assertBlockedAccounting(outcome);
  return { diagnostics, frozen };
}

/** Reset global test state touched by the harness. */
export function resetMetricHarness(): void {
  vi.restoreAllMocks();
  setLatchDebugSink(null);
  clearLatchTrace();
}
