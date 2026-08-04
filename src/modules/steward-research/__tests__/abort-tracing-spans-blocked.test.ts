// Steward Research — tracing under an abort-triggered refusal.
//
// Counters answer "how much touched the wire". Traces answer "what did we say
// happened". They can disagree: a redirect retry or a hop-splitting branch that
// is refused after the freeze must not leave behind a span that reads like
// progress. Either nothing is emitted for it, or it is emitted flagged as
// blocked — consistently, with frozen state and no counter movement.
//
// The latch debug sink is the tracing surface here (one entry per span, with
// snapshot attributes), and the redirect hop trail is the higher-level span
// set that ends up in the audit event stream.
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

// ------------------------------------------------------------------ fixtures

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

function serve(routes: Record<string, () => Response>, options: ServeOptions = {}) {
  let dialIndex = 0;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    }
    const index = dialIndex++;
    options.onDial?.(index, url);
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

function recordSpans() {
  const entries: LatchLogEntry[] = [];
  setLatchDebugSink((entry) => entries.push(entry));
  return entries;
}

/** Spans that claim real wire progress. None of these may follow a freeze. */
const PROGRESS_SPANS = new Set<LatchLogEntry["event"]>(["opened", "dial", "frame"]);
/** Spans that explicitly declare refused activity. */
const BLOCKED_SPANS = new Set<LatchLogEntry["event"]>([
  "blocked_dial",
  "blocked_frame",
  "refreeze_attempt",
]);

/** Split one operation's spans at its freeze span. */
function spansFor(entries: LatchLogEntry[], operationId: string) {
  const own = entries.filter((e) => e.operationId === operationId);
  const freezeAt = own.findIndex((e) => e.event === "freeze");
  return { own, freezeAt, after: freezeAt >= 0 ? own.slice(freezeAt + 1) : [] };
}

async function abortDuring(prefix: string, count: number, abortAtDial: number) {
  const entries = recordSpans();
  const controller = new AbortController();
  const c = chain(count, () => ok(), prefix);
  serve(c.routes, {
    onDial: (index) => index === abortAtDial && controller.abort(),
  });
  const result = await fetchSource(c.urls[0]!, { signal: controller.signal });
  return { entries, result, urls: c.urls };
}

// ------------------------------------------- 1. no progress spans after freeze
describe("abort-triggered refusal emits no progress spans", () => {
  it("emits no dial or frame span after the freeze span", async () => {
    const { entries, result } = await abortDuring("tracea", 6, 1);
    const latch = result.latch!;

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(latch.state).toBe("frozen");

    const s = spansFor(entries, latch.operationId);
    expect(s.freezeAt).toBeGreaterThanOrEqual(0);
    for (const span of s.after) {
      expect(PROGRESS_SPANS.has(span.event)).toBe(false);
    }
  });

  it("flags every post-freeze span as blocked, with frozen state attributes", async () => {
    const { entries, result } = await abortDuring("traceb", 6, 1);
    const s = spansFor(entries, result.latch!.operationId);

    for (const span of s.after) {
      expect(BLOCKED_SPANS.has(span.event) || span.event === "violation").toBe(true);
      expect(span.snapshot.state).toBe("frozen");
    }
  });

  it("emits exactly one freeze span no matter how many refusals arrive", async () => {
    const entries = recordSpans();
    const controller = new AbortController();
    const c = chain(5, () => ok(), "tracec");
    serve(c.routes, { onDial: (index) => index >= 1 && controller.abort() });

    const result = await fetchSource(c.urls[0]!, { signal: controller.signal });
    const s = spansFor(entries, result.latch!.operationId);

    expect(s.own.filter((e) => e.event === "freeze")).toHaveLength(1);
    // Any repeat refusal is traced as a refreeze attempt, never a second freeze.
    for (const span of s.own.filter((e) => e.event === "refreeze_attempt")) {
      expect(span.snapshot.state).toBe("frozen");
    }
  });

  it("records no latch violations, so blocked spans are the only residue", async () => {
    const { result } = await abortDuring("traced", 6, 2);
    expect(result.latch!.violations).toEqual([]);
  });
});

// -------------------------------------------- 2. redirect retry span accounting
describe("redirect retry emits no span for hops it never took", () => {
  it("stops the hop trail at the refusal even when the chain continues", async () => {
    const { result } = await abortDuring("traceretry", MAX_REDIRECTS + 2, 0);

    const followed = result.hops.filter((h) => h.outcome === "followed");
    const refused = result.hops.filter((h) => h.outcome === "refused");

    expect(followed.length).toBeLessThan(MAX_REDIRECTS);
    // A refusal is either traced as a refused hop or leaves no hop at all —
    // never as a followed hop.
    expect(refused.every((h) => Boolean(h.reason))).toBe(true);
  });

  it("maps refused hops to refusal events and never to followed events", async () => {
    const { result, urls } = await abortDuring("tracemap", 6, 1);
    const events = redirectHopEvents("mission-1", urls[0]!, result.hops);

    expect(events).toHaveLength(result.hops.length);
    events.forEach((event, index) => {
      const hop = result.hops[index]!;
      const payload = event.payload!;
      expect(payload.hopIndex).toBe(index);
      if (hop.outcome === "refused") {
        expect(event.name).toBe(REDIRECT_REFUSED_EVENT);
        expect(payload.reason).toBeTruthy();
      } else {
        expect(event.name).toBe(REDIRECT_FOLLOWED_EVENT);
        expect(payload.reason).toBeNull();
      }
    });
    // At most one refusal, and if present it terminates the trail.
    const refusedIndexes = result.hops
      .map((h, i) => (h.outcome === "refused" ? i : -1))
      .filter((i) => i >= 0);
    expect(refusedIndexes.length).toBeLessThanOrEqual(1);
    for (const i of refusedIndexes) expect(i).toBe(result.hops.length - 1);
  });

  it("never traces more followed hops than dials the latch accepted", async () => {
    const { result } = await abortDuring("tracecount", 8, 2);
    const followed = result.hops.filter((h) => h.outcome === "followed").length;
    expect(followed).toBeLessThanOrEqual(result.latch!.dials);
  });
});

// ------------------------------------------- 3. hop splitting after the freeze
describe("hop splitting after an abort adds no spans", () => {
  it("emits no span for same-host splits served after the freeze", async () => {
    const entries = recordSpans();
    const controller = new AbortController();
    const routes: Record<string, () => Response> = {
      "https://tracesplit.example/a": () => redirect("https://tracesplit.example/a/b"),
      "https://tracesplit.example/a/b": () => redirect("https://tracesplit.example/a/b/c"),
      "https://tracesplit.example/a/b/c": () => redirect("https://tracesplit.example/a/b/c/d"),
      "https://tracesplit.example/a/b/c/d": () => ok(),
    };
    serve(routes, { onDial: (index) => index === 1 && controller.abort() });

    const result = await fetchSource("https://tracesplit.example/a", {
      signal: controller.signal,
    });
    const latch = result.latch!;
    const s = spansFor(entries, latch.operationId);

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(s.after.some((e) => PROGRESS_SPANS.has(e.event))).toBe(false);
    // The deepest split was never traced as a followed hop.
    expect(
      result.hops.some(
        (h) => h.outcome === "followed" && h.to === "https://tracesplit.example/a/b/c/d",
      ),
    ).toBe(false);
  });

  it("keeps span attributes pinned to the freeze snapshot", async () => {
    const { entries, result } = await abortDuring("tracepin", 6, 1);
    const s = spansFor(entries, result.latch!.operationId);
    const freeze = s.own[s.freezeAt]!;

    for (const span of s.after) {
      expect(span.snapshot.seq).toBe(freeze.snapshot.seq);
      expect(span.snapshot.bytes).toBe(freeze.snapshot.bytes);
      expect(span.snapshot.frames).toBe(freeze.snapshot.frames);
      expect(span.snapshot.dials).toBe(freeze.snapshot.dials);
    }
  });
});

// ------------------------------------------------------ 4. per-operation scope
describe("blocked tracing is scoped to the refused operation", () => {
  it("leaves a concurrent healthy operation's spans untouched", async () => {
    const entries = recordSpans();
    const controller = new AbortController();
    const bad = chain(4, () => ok(), "tracebad");
    const good = chain(3, () => ok("<html><title>Fine</title></html>"), "tracegood");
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

    const healthySpans = spansFor(entries, healthy.latch!.operationId);
    expect(healthySpans.freezeAt).toBe(-1);
    expect(healthySpans.own.some((e) => BLOCKED_SPANS.has(e.event))).toBe(false);
    expect(healthy.latch!.state).toBe("open");

    const refusedSpans = spansFor(entries, refused.latch!.operationId);
    expect(refusedSpans.freezeAt).toBeGreaterThanOrEqual(0);
    // No span leaked across operation boundaries.
    for (const span of refusedSpans.own) {
      expect(span.operationId).toBe(refused.latch!.operationId);
    }
  });
});
