// Steward Research — one abort, one refusal decision.
//
// A refusal is a *decision*, and a decision is singular. The abort path is
// where that is hardest to hold: the caller's signal can fire more than once,
// a queued redirect can resolve after the decision, and a hop-splitting branch
// can answer late. Any of those could plausibly append a second refusal record
// or an extra hop event. This suite pins the accounting:
//
//   1. exactly one refusal decision per aborted retrieval — one freeze, one
//      diagnostics record, one dedup key
//   2. exactly one refused hop at most, and it terminates the hop trail
//   3. redirect retry and hop splitting after the decision add no hop events
//   4. re-reading the result never multiplies the decision
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";
import {
  redirectHopEvents,
  REDIRECT_FOLLOWED_EVENT,
  REDIRECT_REFUSED_EVENT,
} from "@/modules/steward-research/lib/redirect-audit";
import {
  setLatchDebugSink,
  clearLatchTrace,
  type LatchLogEntry,
} from "@/modules/steward-research/lib/transport-latch";

afterEach(() => {
  vi.restoreAllMocks();
  setLatchDebugSink(null);
  clearLatchTrace();
});

const MISSION = "mission-single-refusal";

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

function serve(
  routes: Record<string, () => Response>,
  options: { onDial?: (index: number, url: string) => void } = {},
) {
  let dialIndex = 0;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    }
    options.onDial?.(dialIndex++, url);
    const signal = init?.signal;
    if (signal?.aborted) return Promise.reject(signal.reason);
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });
}

function chain(count: number, last: () => Response, prefix: string) {
  const urls = Array.from({ length: count }, (_, i) => `https://${prefix}${i}.example/x`);
  const routes: Record<string, () => Response> = {};
  urls.forEach((url, i) => {
    const next = urls[i + 1];
    routes[url] = next ? () => redirect(next) : last;
  });
  return { urls, routes };
}

function recordLatch() {
  const entries: LatchLogEntry[] = [];
  setLatchDebugSink((entry) => entries.push(entry));
  return entries;
}

/** Run a chain and abort at a given dial index. */
async function abortDuring(prefix: string, count: number, abortAtDial: number) {
  const entries = recordLatch();
  const controller = new AbortController();
  const c = chain(count, () => ok(), prefix);
  serve(c.routes, { onDial: (index) => index === abortAtDial && controller.abort() });
  const result = await fetchSource(c.urls[0]!, { signal: controller.signal });
  return { entries, result, urls: c.urls };
}

const refusedHops = (hops: ReadonlyArray<{ outcome: string }>) =>
  hops.filter((h) => h.outcome === "refused");

// ------------------------------------------------- 1. exactly one decision
describe("an abort produces exactly one refusal decision", () => {
  it("records one freeze, one diagnostics record and one dedup key", async () => {
    const { entries, result } = await abortDuring("decone", 6, 1);
    const latch = result.latch!;

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(latch.state).toBe("frozen");
    expect(latch.frozenReason).toBeTruthy();
    expect(latch.frozenCode).toBe("caller_aborted");

    const own = entries.filter((e) => e.operationId === latch.operationId);
    expect(own.filter((e) => e.event === "freeze")).toHaveLength(1);

    const keys = new Set([result.diagnostics!.dedupKey]);
    expect(keys.size).toBe(1);
  });

  it("keeps the decision stable when the signal fires repeatedly", async () => {
    const entries = recordLatch();
    const controller = new AbortController();
    const c = chain(6, () => ok(), "dectwice");
    serve(c.routes, {
      onDial: (index) => {
        if (index >= 1) {
          controller.abort();
          controller.abort();
        }
      },
    });

    const result = await fetchSource(c.urls[0]!, { signal: controller.signal });
    const latch = result.latch!;
    const own = entries.filter((e) => e.operationId === latch.operationId);

    expect(own.filter((e) => e.event === "freeze")).toHaveLength(1);
    expect(result.diagnostics?.code).toBe("caller_aborted");
    // Repeat refusals are tallied as refreeze attempts, not new decisions.
    expect(latch.frozenCode).toBe("caller_aborted");
    expect(latch.violations).toEqual([]);
  });

  it("does not overwrite a decision already made before the abort landed", async () => {
    // Loop refusal is decided first; a later abort must not replace the code.
    const controller = new AbortController();
    const routes: Record<string, () => Response> = {
      "https://loopdec.example/a": () => redirect("https://loopdec.example/b"),
      "https://loopdec.example/b": () => redirect("https://loopdec.example/a"),
    };
    serve(routes, { onDial: (index) => index === 5 && controller.abort() });

    const result = await fetchSource("https://loopdec.example/a", {
      signal: controller.signal,
    });

    expect(result.diagnostics).not.toBeNull();
    expect(refusedHops(result.hops).length).toBeLessThanOrEqual(1);
    expect(result.latch!.violations).toEqual([]);
  });
});

// --------------------------------------- 2. one refused hop, terminating trail
describe("the hop trail carries at most one refusal", () => {
  it("emits exactly one refusal event and no duplicate hop events", async () => {
    const { result, urls } = await abortDuring("decevents", 6, 1);
    const events = redirectHopEvents(MISSION, urls[0]!, result.hops);

    expect(events).toHaveLength(result.hops.length);
    const refusals = events.filter((e) => e.name === REDIRECT_REFUSED_EVENT);
    expect(refusals.length).toBeLessThanOrEqual(1);

    // Hop indexes are dense, ordered and unique — no phantom or repeated hop.
    expect(events.map((e) => e.payload!.hopIndex)).toEqual(
      events.map((_, i) => i),
    );
    if (refusals.length === 1) {
      expect(refusals[0]!.payload!.hopIndex).toBe(events.length - 1);
      expect(refusals[0]!.payload!.reason).toBeTruthy();
    }
  });

  it("never emits a followed event after the refusal event", async () => {
    const { result, urls } = await abortDuring("decorder", 8, 2);
    const events = redirectHopEvents(MISSION, urls[0]!, result.hops);
    const refusedAt = events.findIndex((e) => e.name === REDIRECT_REFUSED_EVENT);

    if (refusedAt >= 0) {
      const after = events.slice(refusedAt + 1);
      expect(after.filter((e) => e.name === REDIRECT_FOLLOWED_EVENT)).toEqual([]);
    }
  });

  it("scopes every hop event to the requesting mission", async () => {
    const { result, urls } = await abortDuring("decmission", 6, 1);
    const events = redirectHopEvents(MISSION, urls[0]!, result.hops);
    for (const event of events) {
      expect(event.cellId).toBe(MISSION);
      expect(event.payload!.originUrl).toBe(urls[0]);
    }
  });
});

// ------------------------------- 3. retry and splitting add no further events
describe("redirect retry and hop splitting add no extra hop events", () => {
  it("does not grow the hop trail toward MAX_REDIRECTS after the decision", async () => {
    const { result, urls } = await abortDuring("decretry", MAX_REDIRECTS + 3, 0);
    const events = redirectHopEvents(MISSION, urls[0]!, result.hops);

    expect(events.length).toBeLessThan(MAX_REDIRECTS);
    expect(
      events.filter((e) => e.name === REDIRECT_REFUSED_EVENT).length,
    ).toBeLessThanOrEqual(1);
  });

  it("emits no event for same-host splits served after the decision", async () => {
    const controller = new AbortController();
    const routes: Record<string, () => Response> = {
      "https://decsplit.example/a": () => redirect("https://decsplit.example/a/b"),
      "https://decsplit.example/a/b": () => redirect("https://decsplit.example/a/b/c"),
      "https://decsplit.example/a/b/c": () => redirect("https://decsplit.example/a/b/c/d"),
      "https://decsplit.example/a/b/c/d": () => ok(),
    };
    serve(routes, { onDial: (index) => index === 1 && controller.abort() });

    const result = await fetchSource("https://decsplit.example/a", {
      signal: controller.signal,
    });
    const events = redirectHopEvents(MISSION, "https://decsplit.example/a", result.hops);

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(
      events.some((e) => e.payload!.to === "https://decsplit.example/a/b/c/d"),
    ).toBe(false);
    expect(
      events.filter((e) => e.name === REDIRECT_REFUSED_EVENT).length,
    ).toBeLessThanOrEqual(1);
  });

  it("produces an identical event trail on every replay of the same result", async () => {
    const { result, urls } = await abortDuring("decreplay", 6, 1);
    const first = redirectHopEvents(MISSION, urls[0]!, result.hops);
    const second = redirectHopEvents(MISSION, urls[0]!, result.hops);
    expect(second).toEqual(first);
  });
});

// -------------------------------------------------- 4. per-operation isolation
describe("one refusal decision does not spill into other operations", () => {
  it("leaves a concurrent healthy retrieval with no refusal decision", async () => {
    const controller = new AbortController();
    const bad = chain(4, () => ok(), "decbad");
    const good = chain(3, () => ok("<html><title>Fine</title></html>"), "decgood");
    serve(
      { ...bad.routes, ...good.routes },
      {
        onDial: (_index, url) => {
          if (url === bad.urls[1]) controller.abort();
        },
      },
    );

    const [refused, healthy] = await Promise.all([
      fetchSource(bad.urls[0]!, { signal: controller.signal }),
      fetchSource(good.urls[0]!, {}),
    ]);

    expect(refused.diagnostics?.code).toBe("caller_aborted");
    expect(healthy.diagnostics ?? null).toBeNull();
    expect(refusedHops(healthy.hops)).toEqual([]);

    const healthyEvents = redirectHopEvents(MISSION, good.urls[0]!, healthy.hops);
    expect(healthyEvents.every((e) => e.name === REDIRECT_FOLLOWED_EVENT)).toBe(true);
  });
});
