// Steward Research — an aborted hop is final: no retry, no backoff, no fallback.
//
// The sibling suite (`refusal-no-retry-or-fallback`) proves this for refusals
// the adapter decides itself. This one proves it for the other actor: the
// caller's AbortController. An abort is not a transport hiccup, and the danger
// is that some layer treats it like one — "the dial failed, try the mirror",
// "the name has three A records, try the next", "the previous origin worked,
// fall back to it", "schedule a retry in 200ms".
//
// To make any such behaviour visible, every scenario deliberately *offers*
// alternatives the adapter could reach for:
//   • mirror origins serving the identical document,
//   • multi-A-record DNS for every hop name,
//   • earlier origins in the chain that answered happily a moment ago,
//   • a `link` header advertising an alternate location.
//
// The invariants after the abort:
//   1. Zero dials are issued after the abort instant — to any origin.
//   2. No URL is dialled twice; no mirror or alternate origin is dialled at all.
//   3. No timer is left scheduled, and advancing the clock arbitrarily far
//      produces no further dials.
//   4. The result is a structured `caller_aborted` refusal, and the latch
//      records one freeze and blocks any dial attempted afterwards.
import { describe, it, expect, vi, afterEach } from "vitest";

import { fetchSource } from "@/modules/steward-research/lib/fetch-adapter.server";
import { createTransportLatch } from "@/modules/steward-research/lib/transport-latch";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const OK_BODY = "<html><title>Report</title></html>";

interface Dial {
  seq: number;
  url: string;
  origin: string;
}

interface Route {
  location?: string;
  status?: number;
  body?: string;
  /** Extra headers, e.g. a `link` advertising an alternate location. */
  headers?: Record<string, string>;
  /** Reject the dial, as a transport failure would. */
  fail?: string;
}

interface AbortLedger {
  dials: Dial[];
  /** Dial sequence at the instant the operation signal aborted. */
  abortedAtSeq: number | null;
  /** Names resolved through DNS, in order (resolution is not a dial). */
  resolved: string[];
  countFor: (url: string) => number;
  originCount: (origin: string) => number;
  urls: () => string[];
  origins: () => string[];
}

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

/**
 * A dial ledger with a caller-abort hook. `onDial` runs *before* the dial is
 * recorded, which is the window a test uses to fire the caller's abort exactly
 * between two hops of a live redirect chain.
 */
function abortLedger(
  routes: Record<string, Route>,
  opts: {
    /** Multi-record DNS by default: a fallback dialler would have options. */
    dns?: (name: string) => string[];
    onDial?: (url: string, index: number) => void | Promise<void>;
  } = {},
): AbortLedger {
  const dns = opts.dns ?? (() => ["93.184.216.34", "93.184.216.35", "93.184.216.36"]);
  let seq = 0;
  let dialIndex = 0;

  const ledger: AbortLedger = {
    dials: [],
    abortedAtSeq: null,
    resolved: [],
    countFor: (url) => ledger.dials.filter((d) => d.url === url).length,
    originCount: (origin) => ledger.dials.filter((d) => d.origin === origin).length,
    urls: () => ledger.dials.map((d) => d.url),
    origins: () => ledger.dials.map((d) => d.origin),
  };

  const markAbort = () => {
    if (ledger.abortedAtSeq === null) ledger.abortedAtSeq = seq;
  };

  const watched = new Set<AbortSignal>();

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal && !watched.has(signal)) {
      watched.add(signal);
      signal.addEventListener("abort", markAbort, { once: true });
    }

    // DNS resolution is not a dial, but it is recorded: a retry loop that
    // re-resolves a name in the hope of a different address would show here.
    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      ledger.resolved.push(name);
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return new Response(JSON.stringify(answer), { status: 200 });
    }

    // The race window: the caller may abort here, before this hop is written.
    await opts.onDial?.(url, dialIndex++);

    if (signal?.aborted) {
      markAbort();
      throw signal.reason ?? new Error("aborted");
    }

    ledger.dials.push({ seq: ++seq, url, origin: originOf(url) });

    const route = routes[url];
    if (!route) return new Response("no route", { status: 404 });
    if (route.fail) throw new Error(route.fail);

    const status = route.status ?? (route.location ? 302 : 200);
    const headers: Record<string, string> = {
      "content-type": "text/html",
      ...(route.headers ?? {}),
    };
    if (route.location) headers["location"] = route.location;
    return new Response(
      route.body ?? (route.location ? "<html>redirecting</html>" : OK_BODY),
      { status, headers },
    );
  });

  return ledger;
}

function chain(depth: number, prefix = "hop") {
  return Array.from({ length: depth }, (_, i) => `https://${prefix}${i}.example/x`);
}

function chainRoutes(hops: string[], last: Route): Record<string, Route> {
  const routes: Record<string, Route> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? { location: next } : last;
  });
  return routes;
}

/** Mirrors of the same document on other origins — pure fallback bait. */
function mirrorRoutes(mirrors: string[]): Record<string, Route> {
  return Object.fromEntries(mirrors.map((m) => [m, { body: "SHOULD NEVER BE SERVED" }]));
}

function expectNoRepeatDials(ledger: AbortLedger) {
  const counts = new Map<string, number>();
  for (const dial of ledger.dials) counts.set(dial.url, (counts.get(dial.url) ?? 0) + 1);
  expect(
    [...counts.entries()].filter(([, n]) => n > 1),
    "URLs dialled more than once",
  ).toEqual([]);
}

function expectNeverDialled(ledger: AbortLedger, urls: string[]) {
  for (const url of urls) expect(ledger.countFor(url), `dialled ${url}`).toBe(0);
}

function expectNoDialsAfterAbort(ledger: AbortLedger) {
  expect(ledger.abortedAtSeq).not.toBeNull();
  const after = ledger.dials.filter((d) => d.seq > ledger.abortedAtSeq!);
  expect(after.map((d) => d.url), "dials issued after abort").toEqual([]);
}

// ------------------------------------ 1. Abort mid-chain, mirrors available
describe("an aborted hop is never retried, even with mirrors on offer", () => {
  for (const cut of [1, 2, 3]) {
    it(`stops at hop ${cut} and never dials a mirror origin`, async () => {
      const hops = chain(5);
      const mirrors = chain(5, "mirror");
      const controller = new AbortController();
      const ledger = abortLedger(
        {
          ...chainRoutes(hops, { body: OK_BODY }),
          ...mirrorRoutes(mirrors),
        },
        {
          onDial: (_url, index) => {
            if (index === cut) controller.abort();
          },
        },
      );

      const result = await fetchSource(hops[0]!, { signal: controller.signal });

      expect(result.refused).toBe(true);
      expect(result.diagnostics?.code).toBe("caller_aborted");
      expect(ledger.urls()).toEqual(hops.slice(0, cut));
      expectNeverDialled(ledger, [...hops.slice(cut), ...mirrors]);
      expectNoRepeatDials(ledger);
      expectNoDialsAfterAbort(ledger);
    });
  }

  it("does not fall back to an earlier origin that answered successfully", async () => {
    const hops = chain(4);
    const controller = new AbortController();
    const ledger = abortLedger(chainRoutes(hops, { body: OK_BODY }), {
      onDial: (_u, i) => {
        if (i === 3) controller.abort();
      },
    });

    await fetchSource(hops[0]!, { signal: controller.signal });

    // Each earlier origin answered a 302 a moment ago; none is revisited.
    for (const url of hops.slice(0, 3)) expect(ledger.countFor(url)).toBe(1);
    expectNoRepeatDials(ledger);
    expectNoDialsAfterAbort(ledger);
  });

  it("ignores an alternate location advertised by a link header", async () => {
    const hops = chain(3);
    const alternate = "https://alternate.example/x";
    const controller = new AbortController();
    const ledger = abortLedger(
      {
        [hops[0]!]: { location: hops[1]!, headers: { link: `<${alternate}>; rel="alternate"` } },
        [hops[1]!]: { location: hops[2]! },
        [hops[2]!]: { body: OK_BODY },
        [alternate]: { body: "SHOULD NEVER BE SERVED" },
      },
      {
        onDial: (_u, i) => {
          if (i === 1) controller.abort();
        },
      },
    );

    const result = await fetchSource(hops[0]!, { signal: controller.signal });

    expect(result.refused).toBe(true);
    expectNeverDialled(ledger, [alternate, hops[1]!, hops[2]!]);
    expectNoDialsAfterAbort(ledger);
  });

  it("does not re-resolve or re-dial when every name has multiple A records", async () => {
    const hops = chain(4);
    const controller = new AbortController();
    const ledger = abortLedger(chainRoutes(hops, { body: OK_BODY }), {
      dns: () => ["93.184.216.34", "93.184.216.35", "203.0.113.7"],
      onDial: (_u, i) => {
        if (i === 2) controller.abort();
      },
    });

    await fetchSource(hops[0]!, { signal: controller.signal });

    // Three addresses were available for every name; not one was tried as a
    // fallback. A name is resolved at most twice by design (origin admission
    // and the hop-time rebinding re-check) and never again hunting for a
    // better address, and no name past the abort is resolved at all.
    const counts = new Map<string, number>();
    for (const name of ledger.resolved) counts.set(name, (counts.get(name) ?? 0) + 1);
    expect([...counts.values()].filter((n) => n > 2)).toEqual([]);
    expect(ledger.resolved).not.toContain("hop3.example");
    expect(ledger.urls()).toEqual(hops.slice(0, 2));
    expectNoDialsAfterAbort(ledger);
  });
});

// -------------------------------------------- 2. Abort during a failing dial
describe("an abort during a transport failure does not become a retry", () => {
  it("does not retry a hop that failed at the same moment the caller aborted", async () => {
    const hops = ["https://f0.example/x", "https://f1.example/x"];
    const mirrors = ["https://f0-mirror.example/x", "https://f1-mirror.example/x"];
    const controller = new AbortController();
    const ledger = abortLedger(
      {
        [hops[0]!]: { location: hops[1]! },
        [hops[1]!]: { fail: "socket hang up" },
        ...mirrorRoutes(mirrors),
      },
      {
        onDial: (url) => {
          if (url === hops[1]!) controller.abort();
        },
      },
    );

    const result = await fetchSource(hops[0]!, { signal: controller.signal });

    expect(result.ok).toBe(false);
    expect(ledger.countFor(hops[1]!)).toBe(0);
    expectNeverDialled(ledger, mirrors);
    expectNoRepeatDials(ledger);
  });

  it("does not retry after a failure that precedes the abort", async () => {
    const first = "https://g0.example/x";
    const second = "https://g1.example/x";
    const controller = new AbortController();
    const ledger = abortLedger({
      [first]: { location: second },
      [second]: { fail: "ECONNRESET" },
    });

    const result = await fetchSource(first, { signal: controller.signal });
    controller.abort(); // late abort, after the operation already settled

    expect(result.ok).toBe(false);
    expect(ledger.countFor(second)).toBe(1); // dialled once, never again
    expectNoRepeatDials(ledger);
  });
});

// --------------------------------------------------- 3. No scheduled backoff
describe("aborting schedules no backoff and leaves no timer behind", () => {
  it("clears every timer and produces no dials as the clock runs on", async () => {
    vi.useFakeTimers();
    const hops = chain(4);
    const mirrors = chain(4, "mirror");
    const controller = new AbortController();
    const ledger = abortLedger(
      { ...chainRoutes(hops, { body: OK_BODY }), ...mirrorRoutes(mirrors) },
      {
        onDial: (_u, i) => {
          if (i === 2) controller.abort();
        },
      },
    );

    const result = await fetchSource(hops[0]!, { signal: controller.signal });

    expect(result.refused).toBe(true);
    const dialsAtReturn = ledger.dials.length;
    expect(vi.getTimerCount()).toBe(0);

    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);

    expect(ledger.dials.length).toBe(dialsAtReturn);
    expectNeverDialled(ledger, mirrors);
  });

  it("stays quiet across repeated clock advances at every abort depth", async () => {
    for (const cut of [1, 2, 3]) {
      vi.useFakeTimers();
      const hops = chain(4, `c${cut}h`);
      const controller = new AbortController();
      const ledger = abortLedger(chainRoutes(hops, { body: OK_BODY }), {
        onDial: (_u, i) => {
          if (i === cut) controller.abort();
        },
      });

      const result = await fetchSource(hops[0]!, { signal: controller.signal });
      expect(result.refused).toBe(true);

      for (const ms of [1, 10, 100, 1_000, 30_000, 300_000]) {
        await vi.advanceTimersByTimeAsync(ms);
      }

      expect(ledger.urls()).toEqual(hops.slice(0, cut));
      expect(vi.getTimerCount()).toBe(0);

      vi.useRealTimers();
      vi.restoreAllMocks();
    }
  });

  it("does not defer a dial past a pre-aborted signal", async () => {
    vi.useFakeTimers();
    const hops = chain(3, "pre");
    const controller = new AbortController();
    controller.abort();
    const ledger = abortLedger(chainRoutes(hops, { body: OK_BODY }));

    const result = await fetchSource(hops[0]!, { signal: controller.signal });
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(ledger.dials).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

// ------------------------------------------- 4. The latch refuses late dials
describe("the latch blocks any dial a retry layer might attempt after abort", () => {
  it("freezes once and refuses a manual post-abort dial attempt", async () => {
    const hops = chain(4, "latch");
    const mirror = "https://latch-mirror.example/x";
    const controller = new AbortController();
    const latch = createTransportLatch("abort-no-retry");
    const ledger = abortLedger(
      { ...chainRoutes(hops, { body: OK_BODY }), [mirror]: { body: "SHOULD NEVER BE SERVED" } },
      {
        onDial: (_u, i) => {
          if (i === 2) controller.abort();
        },
      },
    );

    await fetchSource(hops[0]!, { latch, signal: controller.signal });

    expect(latch.frozen).toBe(true);
    const snapshot = latch.snapshot();
    expect(snapshot.frozenCode).toBe("caller_aborted");

    // Exactly what a retry/fallback layer would do next — and it cannot.
    expect(() => latch.assertDialable(mirror)).toThrow();
    expect(() => latch.assertDialable(hops[3]!)).toThrow();
    expect(latch.snapshot().blockedDials).toBeGreaterThanOrEqual(2);
    // Blocked attempts move no counters and issue no network activity.
    expect(latch.snapshot().bytes).toBe(snapshot.bytes);
    expect(latch.snapshot().frames).toBe(snapshot.frames);
    expect(ledger.countFor(mirror)).toBe(0);
    expectNoDialsAfterAbort(ledger);
  });

  it("records one freeze reason however many times a retry is attempted", async () => {
    const hops = chain(3, "once");
    const controller = new AbortController();
    const latch = createTransportLatch("abort-no-retry-single-freeze");
    abortLedger(chainRoutes(hops, { body: OK_BODY }), {
      onDial: (_u, i) => {
        if (i === 1) controller.abort();
      },
    });

    await fetchSource(hops[0]!, { latch, signal: controller.signal });

    for (let i = 0; i < 5; i++) {
      expect(() => latch.assertDialable(`https://retry${i}.example/x`)).toThrow();
    }

    const snapshot = latch.snapshot();
    expect(snapshot.state).toBe("frozen");
    expect(snapshot.frozenCode).toBe("caller_aborted");
    expect(snapshot.blockedDials).toBeGreaterThanOrEqual(5);
    expect(snapshot.dials).toBe(latch.snapshot().dials);
  });
});
