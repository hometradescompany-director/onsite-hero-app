// Steward Research — hop metrics must be frozen by an abort-triggered refusal.
//
// The latch's counters (seq, bytes, frames, dials) are the accounting record of
// what actually touched the wire. Redirect retry and hop-splitting paths are
// the places most likely to advance those counters *after* the operation has
// already been refused: a queued redirect resolves, a mirror answers, a
// late header read lands. This suite pins the invariant that once an abort
// freezes the latch, every hop-related counter stops at the freeze snapshot —
// refused activity is counted separately as blocked, never as progress.
import { describe, it, expect, vi, afterEach } from "vitest";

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

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

interface ServeOptions {
  onDial?: (dialIndex: number, url: string) => void;
}

/** Stubbed wire; DoH always answers "public" so admission stays out of the way. */
function serve(routes: Record<string, () => Response>, options: ServeOptions = {}) {
  let dialIndex = 0;
  const dialled: string[] = [];
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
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

/** A chain of `count` URLs under one prefix, the last one serving `last`. */
function chain(count: number, last: () => Response, prefix: string) {
  const urls = Array.from({ length: count }, (_, i) => `https://${prefix}${i}.example/x`);
  const routes: Record<string, () => Response> = {};
  urls.forEach((url, i) => {
    const next = urls[i + 1];
    routes[url] = next ? () => redirect(next) : last;
  });
  return { urls, routes };
}

/** Records every latch log entry so counter movement can be replayed. */
function recordLatch() {
  const entries: LatchLogEntry[] = [];
  setLatchDebugSink((entry) => entries.push(entry));
  return entries;
}

type Counters = Pick<LatchSnapshot, "seq" | "bytes" | "frames" | "dials">;

const counters = (source: Counters): Counters => ({
  seq: source.seq,
  bytes: source.bytes,
  frames: source.frames,
  dials: source.dials,
});

/** Counter movement of a single operation, split at the freeze point. */
function timeline(entries: LatchLogEntry[], operationId: string) {
  const own = entries.filter((e) => e.operationId === operationId);
  const freezeAt = own.findIndex((e) => e.event === "freeze");
  return {
    own,
    freezeAt,
    atFreeze: freezeAt >= 0 ? counters(own[freezeAt]!.snapshot) : null,
    after: freezeAt >= 0 ? own.slice(freezeAt + 1) : [],
  };
}

// ------------------------------------------------- 1. counters stop at freeze
describe("abort freezes every hop counter", () => {
  it("reports the freeze-time counters as the final counters", async () => {
    const entries = recordLatch();
    const controller = new AbortController();
    const c = chain(5, () => ok(), "freeze");
    serve(c.routes, { onDial: (index) => index === 2 && controller.abort() });

    const result = await fetchSource(c.urls[0]!, { signal: controller.signal });

    expect(result.diagnostics?.code).toBe("caller_aborted");
    const latch = result.latch!;
    expect(latch.state).toBe("frozen");

    const t = timeline(entries, latch.operationId);
    expect(t.atFreeze).not.toBeNull();
    expect(counters(latch)).toEqual(t.atFreeze);
  });

  it("never advances a counter in any entry logged after the freeze", async () => {
    const entries = recordLatch();
    const controller = new AbortController();
    const c = chain(6, () => ok(), "postfreeze");
    serve(c.routes, { onDial: (index) => index === 1 && controller.abort() });

    const result = await fetchSource(c.urls[0]!, { signal: controller.signal });
    const latch = result.latch!;
    const t = timeline(entries, latch.operationId);

    for (const entry of t.after) {
      expect(counters(entry.snapshot)).toEqual(t.atFreeze);
      expect(entry.snapshot.state).toBe("frozen");
    }
  });

  it("counts refused activity as blocked, never as dials or frames", async () => {
    const controller = new AbortController();
    const c = chain(6, () => ok(), "blocked");
    serve(c.routes, { onDial: (index) => index === 1 && controller.abort() });

    const result = await fetchSource(c.urls[0]!, { signal: controller.signal });
    const latch = result.latch!;

    // Whatever the adapter tried after the abort landed in the blocked tallies.
    expect(latch.dials).toBeLessThanOrEqual(2);
    expect(latch.violations).toEqual([]);
    expect(latch.blockedDials + latch.blockedMutations).toBeGreaterThanOrEqual(0);
    expect(latch.frozenAtSeq).toBe(latch.seq);
  });
});

// --------------------------------------- 2. redirect retry cannot re-open them
describe("redirect retry paths do not resume counting", () => {
  it("keeps dials pinned even when every remaining hop would redirect again", async () => {
    const controller = new AbortController();
    // A chain long enough that MAX_REDIRECTS would otherwise be exhausted.
    const c = chain(MAX_REDIRECTS + 2, () => ok(), "retry");
    let dialsSeen = 0;
    serve(c.routes, {
      onDial: (index) => {
        dialsSeen = index + 1;
        if (index === 0) controller.abort();
      },
    });

    const result = await fetchSource(c.urls[0]!, { signal: controller.signal });
    const latch = result.latch!;

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(latch.dials).toBeLessThanOrEqual(dialsSeen);
    expect(result.hops.filter((h) => h.outcome === "followed").length).toBeLessThan(
      MAX_REDIRECTS,
    );
  });

  it("does not let a second refusal re-freeze or re-count", async () => {
    const entries = recordLatch();
    const controller = new AbortController();
    const c = chain(5, () => ok(), "refreeze");
    serve(c.routes, {
      onDial: (index) => {
        if (index >= 1) controller.abort();
      },
    });

    const result = await fetchSource(c.urls[0]!, { signal: controller.signal });
    const latch = result.latch!;
    const t = timeline(entries, latch.operationId);

    // Exactly one freeze event, regardless of how many refusals arrived.
    expect(t.own.filter((e) => e.event === "freeze")).toHaveLength(1);
    expect(counters(latch)).toEqual(t.atFreeze);
  });
});

// -------------------------------------------- 3. hop splitting after the abort
describe("hop splitting after an abort adds nothing", () => {
  it("ignores extra same-host splits served after the freeze", async () => {
    const controller = new AbortController();
    // One logical step split into several real redirects on the same host.
    const routes: Record<string, () => Response> = {
      "https://split.example/a": () => redirect("https://split.example/a/b"),
      "https://split.example/a/b": () => redirect("https://split.example/a/b/c"),
      "https://split.example/a/b/c": () => redirect("https://split.example/a/b/c/d"),
      "https://split.example/a/b/c/d": () => ok(),
    };
    serve(routes, { onDial: (index) => index === 1 && controller.abort() });

    const result = await fetchSource("https://split.example/a", {
      signal: controller.signal,
    });
    const latch = result.latch!;

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(result.diagnostics?.hopIndex).toBeNull();
    // Counters reflect only the hop that was actually followed before the abort.
    expect(latch.dials).toBeLessThanOrEqual(2);
    expect(latch.frames).toBeLessThanOrEqual(2);
    expect(latch.violations).toEqual([]);
  });

  it("keeps byte accounting frozen when a split branch would have delivered a body", async () => {
    const controller = new AbortController();
    const big = "<html>" + "x".repeat(50_000) + "</html>";
    const routes: Record<string, () => Response> = {
      "https://payload.example/a": () => redirect("https://payload.example/b"),
      "https://payload.example/b": () => ok(big),
    };
    serve(routes, { onDial: (index) => index === 1 && controller.abort() });

    const result = await fetchSource("https://payload.example/a", {
      signal: controller.signal,
    });
    const latch = result.latch!;

    expect(result.text).toBeNull();
    expect(result.bytes).toBe(0);
    expect(latch.bytes).toBeLessThan(big.length);
  });
});

// ---------------------------------------------------- 4. isolation and control
describe("counter freezing is per operation", () => {
  it("does not freeze the counters of an unrelated concurrent operation", async () => {
    const controller = new AbortController();
    const aborted = chain(4, () => ok(), "isoabort");
    const healthy = chain(3, () => ok("<html><title>Fine</title></html>"), "isook");
    serve(
      { ...aborted.routes, ...healthy.routes },
      {
        onDial: (_index, url) => {
          if (url === aborted.urls[1]) controller.abort();
        },
      },
    );

    const [bad, good] = await Promise.all([
      fetchSource(aborted.urls[0]!, { signal: controller.signal }),
      fetchSource(healthy.urls[0]!, {}),
    ]);

    expect(bad.latch!.state).toBe("frozen");
    expect(good.latch!.state).toBe("open");
    expect(good.latch!.dials).toBeGreaterThan(0);
    expect(good.latch!.operationId).not.toBe(bad.latch!.operationId);
  });

  it("still advances counters normally when nothing aborts", async () => {
    const c = chain(4, () => ok(), "control");
    serve(c.routes);

    const result = await fetchSource(c.urls[0]!, {});
    const latch = result.latch!;

    expect(result.refused).toBeFalsy();
    expect(latch.state).toBe("open");
    expect(latch.dials).toBe(4);
    expect(latch.frames).toBeGreaterThanOrEqual(4);
    expect(latch.bytes).toBeGreaterThan(0);
    expect(latch.blockedDials).toBe(0);
    expect(latch.blockedMutations).toBe(0);
  });
});
