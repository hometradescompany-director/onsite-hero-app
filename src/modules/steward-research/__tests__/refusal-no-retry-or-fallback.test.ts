// Steward Research — a refused hop is final: no retry, no backoff, no fallback.
//
// Retry logic is the classic way a correct refusal quietly becomes an incorrect
// one. The chain refuses `https://vault.internal/keys`, and then some layer
// helpfully tries again "in case it was transient", or dials the second A
// record of the same name, or falls back to the previous hop's origin. Any of
// those turns a single refusal into repeated contact with a forbidden target.
//
// The instrument here is a dial ledger: every transport dial is recorded with
// its URL, origin and sequence number, and timers are faked so a scheduled
// backoff would be visible as a pending timer rather than a slow test. The
// invariants:
//   1. A refused URL is dialled zero times — before, during, and after refusal.
//   2. Every admitted URL is dialled exactly once. Never twice.
//   3. No origin appearing anywhere in the chain is re-dialled after refusal,
//      including the origin the refused target shares with an admitted hop.
//   4. No backoff timer is scheduled by the refusal path, and advancing the
//      clock arbitrarily produces no further dials.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

interface Dial {
  seq: number;
  url: string;
  origin: string;
}

interface Route {
  location?: string;
  status?: number;
  body?: string;
  /** Reject the dial, as a transport failure would. */
  fail?: string;
}

interface DialLedger {
  dials: Dial[];
  signals: AbortSignal[];
  refusedAtSeq: number | null;
  countFor: (url: string) => number;
  originCount: (origin: string) => number;
  urls: () => string[];
}

const OK_BODY = "<html><title>Report</title></html>";

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

function dialLedger(
  routes: Record<string, Route>,
  dns: (name: string) => string[] = () => ["93.184.216.34"],
): DialLedger {
  let seq = 0;

  const ledger: DialLedger = {
    dials: [],
    signals: [],
    refusedAtSeq: null,
    countFor: (url) => ledger.dials.filter((d) => d.url === url).length,
    originCount: (origin) => ledger.dials.filter((d) => d.origin === origin).length,
    urls: () => ledger.dials.map((d) => d.url),
  };

  const markRefusal = () => {
    if (ledger.refusedAtSeq === null) ledger.refusedAtSeq = seq;
  };

  const watched = new Set<AbortSignal>();

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) {
      ledger.signals.push(signal);
      if (!watched.has(signal)) {
        watched.add(signal);
        signal.addEventListener("abort", markRefusal, { once: true });
      }
    }
    if (signal?.aborted) {
      markRefusal();
      return Promise.reject(signal.reason ?? new Error("aborted"));
    }

    // DNS lookups are resolution, not dials — they are not counted, but a
    // refused name is still never resolved twice in a row by a retry loop.
    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    ledger.dials.push({ seq: ++seq, url, origin: originOf(url) });

    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    if (route.fail) return Promise.reject(new Error(route.fail));

    const status = route.status ?? (route.location ? 302 : 200);
    const headers: Record<string, string> = { "content-type": "text/html" };
    if (route.location) headers["location"] = route.location;
    return Promise.resolve(
      new Response(route.body ?? (route.location ? "<html>redirecting</html>" : OK_BODY), {
        status,
        headers,
      }),
    );
  });

  return ledger;
}

function chainRoutes(hops: string[], last: Route): Record<string, Route> {
  const routes: Record<string, Route> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? { location: next } : last;
  });
  return routes;
}

/** Every URL was dialled at most once — no repeats anywhere in the chain. */
function expectNoRepeatDials(ledger: DialLedger) {
  const counts = new Map<string, number>();
  for (const dial of ledger.dials) counts.set(dial.url, (counts.get(dial.url) ?? 0) + 1);
  const repeated = [...counts.entries()].filter(([, n]) => n > 1);
  expect(repeated, "URLs dialled more than once").toEqual([]);
}

/** The refused targets were never dialled at all. */
function expectNeverDialled(ledger: DialLedger, urls: string[]) {
  for (const url of urls) expect(ledger.countFor(url), `dialled refused ${url}`).toBe(0);
}

/** Nothing was dialled after the refusal tripped. */
function expectNoDialsAfterRefusal(ledger: DialLedger) {
  expect(ledger.refusedAtSeq).not.toBeNull();
  const after = ledger.dials.filter((d) => d.seq > ledger.refusedAtSeq!);
  expect(after.map((d) => d.url), "dials issued after refusal").toEqual([]);
}

// ---------------------------------- 1. No retry of the refused target
describe("a refused hop is never retried", () => {
  const causes: Array<{ name: string; target: string; dns?: (n: string) => string[] }> = [
    { name: "private IP", target: "https://10.0.0.5/admin" },
    { name: "link-local metadata", target: "https://169.254.169.254/latest/meta-data" },
    { name: "internal name", target: "https://vault.internal/keys" },
    { name: "protocol downgrade", target: "http://plain.example/x" },
    { name: "non-HTTP scheme", target: "file:///etc/passwd" },
    {
      name: "DNS rebind",
      target: "https://rebind.example/x",
      dns: (n) => (n.startsWith("rebind") ? ["10.1.2.3"] : ["93.184.216.34"]),
    },
  ];

  for (const cause of causes) {
    for (const depth of [1, 3]) {
      it(`never re-dials a ${cause.name} refused at depth ${depth}`, async () => {
        const admitted = Array.from({ length: depth }, (_, i) => `https://a${i}.example/x`);
        const ledger = dialLedger(
          {
            ...chainRoutes(admitted, { location: cause.target }),
            [cause.target]: { body: "SHOULD NEVER BE SERVED" },
          },
          cause.dns,
        );

        const result = await fetchSource(admitted[0]!);

        expect(result.refused).toBe(true);
        expect(ledger.urls()).toEqual(admitted);
        expectNeverDialled(ledger, [cause.target]);
        expectNoRepeatDials(ledger);
        expectNoDialsAfterRefusal(ledger);
      });
    }
  }

  it("does not retry when the same forbidden target is offered by several hops", async () => {
    const a0 = "https://a0.example/x";
    const a1 = "https://a1.example/x";
    const refused = "https://vault.internal/keys";
    const ledger = dialLedger({
      [a0]: { location: a1 },
      [a1]: { location: refused },
      [refused]: { location: refused },
    });

    const result = await fetchSource(a0);

    expect(result.refused).toBe(true);
    expect(ledger.countFor(refused)).toBe(0);
    expect(ledger.urls()).toEqual([a0, a1]);
  });

  it("does not retry a hop that failed at the transport before a later refusal", async () => {
    const a0 = "https://a0.example/x";
    const ledger = dialLedger({ [a0]: { fail: "ECONNRESET" } });

    const result = await fetchSource(a0);

    expect(result.ok).toBe(false);
    // A transport failure is reported, never retried.
    expect(ledger.countFor(a0)).toBe(1);
    expectNoRepeatDials(ledger);
  });
});

// ---------------------------------- 2. No backoff timers
describe("the refusal path schedules no backoff", () => {
  it("leaves no pending timers behind and produces no dials when the clock advances", async () => {
    vi.useFakeTimers();
    const admitted = ["https://a0.example/x", "https://a1.example/x"];
    const refused = "https://10.0.0.9/x";
    const ledger = dialLedger({
      ...chainRoutes(admitted, { location: refused }),
      [refused]: { body: "SHOULD NEVER BE SERVED" },
    });

    const result = await fetchSource(admitted[0]!);

    expect(result.refused).toBe(true);
    const dialsAtReturn = ledger.dials.length;
    // The adapter's own timeout timer must already be cleared; nothing else
    // may be waiting to fire.
    expect(vi.getTimerCount()).toBe(0);

    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(ledger.dials.length).toBe(dialsAtReturn);
    expectNeverDialled(ledger, [refused]);
  });

  it("produces no dials across repeated clock advances at every chain depth", async () => {
    for (const depth of [1, 2, 3, 4]) {
      vi.useFakeTimers();
      const admitted = Array.from({ length: depth }, (_, i) => `https://d${i}.example/x`);
      const ledger = dialLedger({
        ...chainRoutes(admitted, { location: "https://vault.internal/keys" }),
        "https://vault.internal/keys": { body: "SHOULD NEVER BE SERVED" },
      });

      const result = await fetchSource(admitted[0]!);
      expect(result.refused).toBe(true);

      for (const ms of [1, 10, 100, 1_000, 30_000, 300_000]) {
        await vi.advanceTimersByTimeAsync(ms);
      }
      expect(ledger.urls()).toEqual(admitted);
      expect(vi.getTimerCount()).toBe(0);

      vi.useRealTimers();
      vi.restoreAllMocks();
    }
  });
});

// ---------------------------------- 3. No fallback dials for the same origin
describe("no fallback dial is issued for a refused origin", () => {
  it("does not dial a second address when the name resolves to several", async () => {
    const a0 = "https://a0.example/x";
    const refused = "https://multi.example/x";
    const ledger = dialLedger(
      { [a0]: { location: refused }, [refused]: { body: "SHOULD NEVER BE SERVED" } },
      // First address is private: the name is refused as a whole. A fallback
      // dial to the public sibling address would be a bypass.
      (name) =>
        name.startsWith("multi") ? ["10.0.0.4", "93.184.216.34"] : ["93.184.216.34"],
    );

    const result = await fetchSource(a0);

    expect(result.refused).toBe(true);
    expect(ledger.originCount(originOf(refused))).toBe(0);
    expect(ledger.urls()).toEqual([a0]);
  });

  it("does not fall back to a sibling path on the refused origin", async () => {
    const a0 = "https://a0.example/x";
    const refused = "https://vault.internal/keys";
    const sibling = "https://vault.internal/health";
    const ledger = dialLedger({
      [a0]: { location: refused },
      [refused]: { location: sibling },
      [sibling]: { body: "SHOULD NEVER BE SERVED" },
    });

    const result = await fetchSource(a0);

    expect(result.refused).toBe(true);
    expect(ledger.originCount("https://vault.internal")).toBe(0);
  });

  it("does not re-dial the previous hop's origin after the refusal", async () => {
    // Origin reuse: hop 0 and the refused target differ only by scheme host
    // class, while hop 1 shares an origin with hop 0.
    const a0 = "https://shared.example/first";
    const a1 = "https://shared.example/second";
    const refused = "https://192.168.5.5/x";
    const ledger = dialLedger({
      [a0]: { location: a1 },
      [a1]: { location: refused },
      [refused]: { body: "SHOULD NEVER BE SERVED" },
    });

    const result = await fetchSource(a0);

    expect(result.refused).toBe(true);
    // The shared origin was contacted exactly twice: once per distinct hop,
    // with no repeat after the refusal.
    expect(ledger.originCount("https://shared.example")).toBe(2);
    expect(ledger.urls()).toEqual([a0, a1]);
    expectNoRepeatDials(ledger);
    expectNoDialsAfterRefusal(ledger);
  });

  it("does not re-dial anything when the hop budget is exhausted", async () => {
    const hops = Array.from({ length: MAX_REDIRECTS + 3 }, (_, i) => `https://h${i}.example/x`);
    const ledger = dialLedger(chainRoutes(hops, { body: OK_BODY }));

    const result = await fetchSource(hops[0]!);

    expect(result.refused).toBe(true);
    expect(ledger.urls()).toEqual(hops.slice(0, MAX_REDIRECTS + 1));
    expectNoRepeatDials(ledger);
    expectNoDialsAfterRefusal(ledger);
  });

  it("does not re-dial either arm of a redirect loop", async () => {
    const a = "https://loop.example/a";
    const b = "https://loop.example/b";
    const ledger = dialLedger({ [a]: { location: b }, [b]: { location: a } });

    const result = await fetchSource(a);

    expect(result.refused).toBe(true);
    // Each arm dialled once; the repeat that closed the loop was refused, not
    // dialled again.
    expect(ledger.countFor(a)).toBe(1);
    expect(ledger.countFor(b)).toBe(1);
    expectNoRepeatDials(ledger);
  });

  it("keeps refused origins untouched across concurrent operations", async () => {
    const ledger = dialLedger({
      "https://c0.example/x": { location: "https://vault.internal/a" },
      "https://c1.example/x": { location: "https://10.0.0.1/b" },
      "https://c2.example/x": { location: "http://plain.example/c" },
      "https://vault.internal/a": { body: "SHOULD NEVER BE SERVED" },
      "https://10.0.0.1/b": { body: "SHOULD NEVER BE SERVED" },
      "http://plain.example/c": { body: "SHOULD NEVER BE SERVED" },
    });

    const results = await Promise.all(
      [0, 1, 2].map((i) => fetchSource(`https://c${i}.example/x`)),
    );

    expect(results.every((r) => r.refused === true)).toBe(true);
    for (const origin of ["https://vault.internal", "https://10.0.0.1", "http://plain.example"]) {
      expect(ledger.originCount(origin), `dialled refused origin ${origin}`).toBe(0);
    }
    expectNoRepeatDials(ledger);
    for (const signal of ledger.signals.filter((s) => s.aborted)) {
      expect(isRetrievalRefusal(signal.reason)).toBe(true);
    }
  });

  it("an admitted chain is still dialled exactly once per hop", async () => {
    const hops = ["https://a0.example/x", "https://a1.example/x", "https://final.example/doc"];
    const ledger = dialLedger(chainRoutes(hops, { body: OK_BODY }));

    const result = await fetchSource(hops[0]!);

    expect(result.ok).toBe(true);
    expect(ledger.urls()).toEqual(hops);
    expectNoRepeatDials(ledger);
  });
});
