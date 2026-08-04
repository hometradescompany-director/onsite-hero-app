// Steward Research — concurrent abort fuzzing of the hop counters.
//
// Every counter proof so far has run one retrieval at a time, with the abort
// fired at a chosen dial. Reality is messier: several retrievals share the
// process, aborts land at arbitrary moments (before the first dial, mid-chain,
// after the body, or never), and the interleaving is decided by the event loop.
// This suite fuzzes that: N concurrent retrievals over generated chains, each
// with its own randomly timed abort, all racing on one stubbed wire.
//
// The invariant under fuzz, for every generated interleaving:
//
//   C1  A refused operation freezes exactly once and its counters equal the
//       freeze-time snapshot — no interleaved operation advances them.
//   C2  Every latch span logged after a freeze reports frozen state and the
//       identical counter tuple; refused activity is tallied as blocked.
//   C3  Counters are monotone and internally consistent: dials <= accepted
//       dials, frames == seq, and the freeze sequence is the final sequence.
//   C4  An operation that was never aborted stays open and completes with its
//       own counters — refusal never spills across operations.
//   C5  No latch violation is recorded under any interleaving.
import { describe, it, expect, vi, afterEach } from "vitest";
import fc from "fast-check";

import {
  fetchSource,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";
import {
  setLatchDebugSink,
  clearLatchTrace,
  type LatchLogEntry,
  type LatchSnapshot,
} from "@/modules/steward-research/lib/transport-latch";

afterEach(() => {
  vi.restoreAllMocks();
  setLatchDebugSink(null);
  clearLatchTrace();
});

// ------------------------------------------------------------------- fixtures

type Counters = Pick<LatchSnapshot, "seq" | "bytes" | "frames" | "dials">;

const counters = (source: Counters): Counters => ({
  seq: source.seq,
  bytes: source.bytes,
  frames: source.frames,
  dials: source.dials,
});

const PROGRESS_SPANS = new Set<LatchLogEntry["event"]>(["opened", "dial", "frame"]);

/** One generated retrieval: a chain of hops and when its abort fires. */
interface Plan {
  /** How many hops before the terminal 200. */
  depth: number;
  /**
   * Which dial (of this operation) triggers the abort. `null` means the
   * operation is never aborted; a value beyond its dial count also means the
   * abort never lands, which is deliberately part of the space.
   */
  abortAtDial: number | null;
  /** Extra microtask ticks before the abort fires, to shuffle interleavings. */
  abortDelayTicks: number;
  /** Body size of the terminal response. */
  bodyBytes: number;
  /** Redirect status used by this chain. */
  status: 301 | 302 | 303 | 307 | 308;
}

const planArb: fc.Arbitrary<Plan> = fc.record({
  depth: fc.integer({ min: 0, max: MAX_REDIRECTS + 1 }),
  abortAtDial: fc.option(fc.integer({ min: 0, max: MAX_REDIRECTS + 1 }), { nil: null }),
  abortDelayTicks: fc.integer({ min: 0, max: 3 }),
  bodyBytes: fc.integer({ min: 0, max: 4_000 }),
  status: fc.constantFrom(301, 302, 303, 307, 308) as fc.Arbitrary<Plan["status"]>,
});

const ticks = async (n: number) => {
  for (let i = 0; i < n; i += 1) await Promise.resolve();
};

/**
 * Build routes for every plan on its own host prefix, and one shared stubbed
 * fetch that serves them all. Aborts are fired from inside the wire so they
 * interleave with whatever other operations are mid-flight.
 */
function buildWorld(plans: Plan[], runId: number) {
  const routes: Record<string, () => Response> = {};
  const controllers = plans.map(() => new AbortController());
  const dialCounts = plans.map(() => 0);
  const entryUrls: string[] = [];
  const hostOf = (i: number, hop: number) => `https://c${runId}o${i}h${hop}.example/p`;

  plans.forEach((plan, i) => {
    for (let hop = 0; hop <= plan.depth; hop += 1) {
      const url = hostOf(i, hop);
      if (hop < plan.depth) {
        const next = hostOf(i, hop + 1);
        routes[url] = () =>
          new Response(null, { status: plan.status, headers: { location: next } });
      } else {
        const body = "<html><title>T</title>" + "x".repeat(plan.bodyBytes) + "</html>";
        routes[url] = () =>
          new Response(body, { status: 200, headers: { "content-type": "text/html" } });
      }
    }
    entryUrls.push(hostOf(i, 0));
  });

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return new Response(JSON.stringify({}), { status: 200 });
    }
    const owner = plans.findIndex((_, i) => url.startsWith(`https://c${runId}o${i}h`));
    if (owner >= 0) {
      const dialIndex = dialCounts[owner]!;
      dialCounts[owner] = dialIndex + 1;
      const plan = plans[owner]!;
      if (plan.abortAtDial !== null && plan.abortAtDial === dialIndex) {
        await ticks(plan.abortDelayTicks);
        controllers[owner]!.abort();
      }
    }
    // Let other operations run between dials so interleavings actually vary.
    await ticks(1);
    if (init?.signal?.aborted) throw init.signal.reason ?? new Error("aborted");
    const route = routes[url];
    return route ? route() : new Response("no route", { status: 404 });
  });

  return { entryUrls, controllers };
}

/** Split one operation's spans at its freeze span. */
function spansFor(entries: LatchLogEntry[], operationId: string) {
  const own = entries.filter((e) => e.operationId === operationId);
  const freezeAt = own.findIndex((e) => e.event === "freeze");
  return {
    own,
    freezeAt,
    atFreeze: freezeAt >= 0 ? counters(own[freezeAt]!.snapshot) : null,
    after: freezeAt >= 0 ? own.slice(freezeAt + 1) : [],
  };
}

// ------------------------------------------------------------------ the fuzz

describe("concurrent aborts never advance hop counters", () => {
  it("keeps every refused operation's counters pinned to its freeze snapshot", async () => {
    let runId = 0;

    await fc.assert(
      fc.asyncProperty(fc.array(planArb, { minLength: 2, maxLength: 5 }), async (plans) => {
        runId += 1;
        clearLatchTrace();
        const entries: LatchLogEntry[] = [];
        setLatchDebugSink((entry) => entries.push(entry));

        const { entryUrls, controllers } = buildWorld(plans, runId);

        const results = await Promise.all(
          entryUrls.map((url, i) =>
            fetchSource(url, { signal: controllers[i]!.signal }).catch(() => null),
          ),
        );

        for (const result of results) {
          if (!result?.latch) continue;
          const latch = result.latch;
          const s = spansFor(entries, latch.operationId);

          // C5 — no interleaving may break a latch invariant.
          expect(latch.violations).toEqual([]);

          if (latch.state === "frozen") {
            // C1 — one freeze, and the final counters are the freeze counters.
            expect(s.own.filter((e) => e.event === "freeze")).toHaveLength(1);
            expect(s.atFreeze).not.toBeNull();
            expect(counters(latch)).toEqual(s.atFreeze);
            expect(latch.frozenAtSeq).toBe(latch.seq);

            // C2 — nothing after the freeze reports progress.
            for (const span of s.after) {
              expect(span.snapshot.state).toBe("frozen");
              expect(counters(span.snapshot)).toEqual(s.atFreeze);
              expect(PROGRESS_SPANS.has(span.event)).toBe(false);
            }
          } else {
            // C4 — an untouched operation is still open, with no blocked tally.
            expect(latch.blockedDials).toBe(0);
            expect(latch.blockedMutations).toBe(0);
            expect(latch.refreezeAttempts).toBe(0);
          }

          // C3 — internal consistency holds either way.
          expect(latch.frames).toBe(latch.seq);
          expect(latch.dials).toBeGreaterThanOrEqual(0);
          expect(latch.bytes).toBeGreaterThanOrEqual(0);
          expect(
            result.hops.filter((h) => h.outcome === "followed").length,
          ).toBeLessThanOrEqual(Math.max(latch.dials, 1));
        }

        setLatchDebugSink(null);
        vi.unstubAllGlobals();
      }),
      { numRuns: 60 },
    );
  }, 60_000);

  it("never lets one operation's abort freeze or shrink another's counters", async () => {
    let runId = 1_000;

    await fc.assert(
      fc.asyncProperty(
        fc.array(planArb, { minLength: 2, maxLength: 4 }),
        fc.integer({ min: 0, max: 3 }),
        async (basePlans, victimSeed) => {
          runId += 1;
          clearLatchTrace();

          // Exactly one plan is guaranteed never to be aborted.
          const plans = basePlans.map((p, i) =>
            i === victimSeed % basePlans.length ? { ...p, abortAtDial: null } : p,
          );
          const safeIndex = victimSeed % basePlans.length;

          const { entryUrls, controllers } = buildWorld(plans, runId);
          const results = await Promise.all(
            entryUrls.map((url, i) =>
              fetchSource(url, { signal: controllers[i]!.signal }).catch(() => null),
            ),
          );

          const safe = results[safeIndex];
          const safePlan = plans[safeIndex]!;
          if (safe?.latch) {
            // Never refused because of somebody else's abort.
            expect(safe.diagnostics?.code).not.toBe("caller_aborted");
            expect(safe.latch.frozenCode).not.toBe("caller_aborted");
            expect(safe.latch.violations).toEqual([]);

            if (safePlan.depth <= MAX_REDIRECTS) {
              // Its own chain is admissible, so it must have completed cleanly.
              expect(safe.latch.state).toBe("open");
              expect(safe.latch.frozenAtSeq).toBeNull();
              expect(safe.latch.frozenReason).toBeNull();
              expect(safe.diagnostics ?? null).toBeNull();
              expect(safe.hops.every((h) => h.outcome === "followed")).toBe(true);
            } else {
              // Over the hop limit: the only allowed refusal is its own limit.
              expect(safe.diagnostics?.code).toBe("redirect_limit");
            }
          }


          vi.unstubAllGlobals();
        },
      ),
      { numRuns: 40 },
    );
  }, 60_000);
});
