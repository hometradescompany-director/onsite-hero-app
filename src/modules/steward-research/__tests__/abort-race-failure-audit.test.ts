// Steward Research — refusal audits under abort/failure races.
//
// A caller abort rarely arrives alone. It can land in the same tick as a
// transport error, a DNS refusal, or the adapter's own 15s timeout. Whichever
// side wins, the audit trail must stay exactly-once and the diagnostics must
// still name the position where the chain actually stopped:
//
//   - one audit event per observed hop, never a duplicate, never a phantom
//   - hopIndex is the redirect hop that decided a refusal, or null when the
//     refusal happened outside a hop (transport, timeout, caller abort)
//   - chainDepth is the number of hops actually followed before stopping
//
// Every scenario races the abort against a failure and asserts the audit is
// identical to the non-raced case.
import { describe, it, expect, vi, afterEach } from "vitest";

import { fetchSource } from "@/modules/steward-research/lib/fetch-adapter.server";
import {
  redirectHopEvents,
  REDIRECT_FOLLOWED_EVENT,
  REDIRECT_REFUSED_EVENT,
} from "@/modules/steward-research/lib/redirect-audit";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const MISSION = "mission-abort-race-audit";

const redirect = (location: string, status = 302) =>
  new Response(null, { status, headers: { location } });

const ok = () =>
  new Response("<html><title>Report</title></html>", {
    status: 200,
    headers: { "content-type": "text/html" },
  });

type Route = () => Response | Promise<Response>;

/**
 * Serve a chain with inline DoH answers so host admission never dials out.
 * `onDial` fires before the route resolves, so a test can race an abort with
 * whatever that dial is about to do.
 */
function serveChain(
  routes: Record<string, Route>,
  opts: {
    dns?: (name: string) => string[];
    onDial?: (url: string, index: number) => void;
  } = {},
) {
  const dns = opts.dns ?? (() => []);
  const dials: string[] = [];
  let index = 0;

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      return new Response(
        JSON.stringify(
          addresses.length ? { Answer: addresses.map((data) => ({ type: 1, data })) } : {},
        ),
        { status: 200 },
      );
    }
    opts.onDial?.(url, index++);
    if (init?.signal?.aborted) throw init.signal.reason ?? new Error("aborted");
    dials.push(url);
    const route = routes[url];
    return route ? await route() : new Response("no route", { status: 404 });
  });

  return { dials };
}

/** Build a chain of `length` redirects ending in a 200. */
function chain(length: number) {
  const urls = Array.from({ length: length + 1 }, (_, i) => `https://hop${i}.example/p`);
  const routes: Record<string, Route> = {};
  urls.forEach((url, i) => {
    const next = urls[i + 1];
    routes[url] = next ? () => redirect(next) : () => ok();
  });
  return { urls, routes };
}

async function auditFor(url: string, signal?: AbortSignal) {
  const result = await fetchSource(url, signal ? { signal } : {});
  return { result, events: redirectHopEvents(MISSION, url, result.hops) };
}

/** Assert the trail is dense, ordered, unique — i.e. audited exactly once. */
function expectExactlyOnce(events: ReturnType<typeof redirectHopEvents>, expected: number) {
  expect(events).toHaveLength(expected);
  expect(events.map((e) => e.payload!.hopIndex)).toEqual(
    Array.from({ length: expected }, (_, i) => i),
  );
  expect(new Set(events.map((e) => `${e.payload!.from}->${e.payload!.to}`)).size).toBe(expected);
}

// --------------------------------------------- 1. Abort races a network error
describe("abort racing a transport failure", () => {
  for (const cut of [0, 1, 2]) {
    it(`audits ${cut} followed hop(s) once when the dial throws in the same tick as abort()`, async () => {
      const { urls, routes } = chain(4);
      const controller = new AbortController();
      // The dial at `cut` both aborts and blows up: two refusal candidates,
      // one audit trail.
      routes[urls[cut]!] = () => {
        controller.abort();
        throw new TypeError("fetch failed: ECONNRESET");
      };
      serveChain(routes);

      const { result, events } = await auditFor(urls[0]!, controller.signal);

      // The transport error is what the operation raised, so that is the
      // diagnostics code — the caller abort still froze the latch first.
      expect(result.ok).toBe(false);
      expect(result.diagnostics!.code).toBe("transport_error");
      // The failing dial never produced a redirect response, so it contributes
      // no hop of its own: only the hops already followed are audited.
      expectExactlyOnce(events, cut);
      expect(events.every((e) => e.name === REDIRECT_FOLLOWED_EVENT)).toBe(true);
      // Outside a redirect decision: no hopIndex, depth = hops followed.
      expect(result.diagnostics!.hopIndex).toBeNull();
      expect(result.diagnostics!.chainDepth).toBe(cut);
    });
  }

  it("keeps one audit trail when abort() fires before, during and after the failure", async () => {
    const { urls, routes } = chain(4);
    const controller = new AbortController();
    routes[urls[2]!] = () => {
      controller.abort();
      controller.abort();
      try {
        throw new TypeError("fetch failed");
      } finally {
        controller.abort();
      }
    };
    serveChain(routes);

    const { result, events } = await auditFor(urls[0]!, controller.signal);

    expectExactlyOnce(events, 2);
    expect(result.diagnostics!.chainDepth).toBe(2);
    expect(result.diagnostics!.hopIndex).toBeNull();
  });

  it("does not re-audit when the same result is mapped twice", async () => {
    const { urls, routes } = chain(3);
    const controller = new AbortController();
    routes[urls[1]!] = () => {
      controller.abort();
      throw new TypeError("fetch failed");
    };
    serveChain(routes);

    const result = await fetchSource(urls[0]!, { signal: controller.signal });
    const first = redirectHopEvents(MISSION, urls[0]!, result.hops);
    const second = redirectHopEvents(MISSION, urls[0]!, result.hops);
    expect(second).toEqual(first);
    expect(result.hops).toHaveLength(1);
  });
});

// --------------------------------------------------- 2. Abort races DNS refusal
describe("abort racing a DNS refusal", () => {
  for (const cut of [1, 2, 3]) {
    it(`attributes the refusal to hop ${cut - 1} when rebinding and abort() collide`, async () => {
      const { urls, routes } = chain(4);
      const controller = new AbortController();
      const privateHost = new URL(urls[cut]!).hostname;
      serveChain(routes, {
        // The target of hop `cut - 1` resolves private: refusal at admission.
        // The caller aborts in the very same lookup, so the hop refusal and
        // the abort are decided against each other.
        dns: (name) => {
          if (name !== privateHost) return ["93.184.216.34"];
          controller.abort();
          return ["10.0.0.5"];
        },
      });

      const { result, events } = await auditFor(urls[0]!, controller.signal);

      expect(result.refused).toBe(true);
      // cut-1 followed hops plus the one refused hop — each audited once.
      expectExactlyOnce(events, cut);
      expect(events.at(-1)!.name).toBe(REDIRECT_REFUSED_EVENT);
      expect(events.at(-1)!.payload!.reason).toBeTruthy();
      expect(events.slice(0, -1).every((e) => e.name === REDIRECT_FOLLOWED_EVENT)).toBe(true);
      // A hop-decided refusal wins the race and keeps its own position.
      expect(result.diagnostics!.hopIndex).toBe(cut - 1);
      expect(result.diagnostics!.chainDepth).toBe(cut - 1);
    });
  }

  it("audits identically whether or not the abort accompanies the DNS refusal", async () => {
    const build = () => chain(3);
    const privateHost = "hop2.example";

    const a = build();
    serveChain(a.routes, {
      dns: (name) => (name === privateHost ? ["127.0.0.1"] : ["93.184.216.34"]),
    });
    const plain = await auditFor(a.urls[0]!);

    vi.restoreAllMocks();

    const b = build();
    const controller = new AbortController();
    serveChain(b.routes, {
      dns: (name) => (name === privateHost ? ["127.0.0.1"] : ["93.184.216.34"]),
      onDial: (_url, index) => {
        if (index === 1) controller.abort();
      },
    });
    const raced = await auditFor(b.urls[0]!, controller.signal);

    expect(raced.events.map((e) => e.name)).toEqual(plain.events.map((e) => e.name));
    expect(raced.events.map((e) => e.payload!.hopIndex)).toEqual(
      plain.events.map((e) => e.payload!.hopIndex),
    );
    expect(raced.result.diagnostics!.hopIndex).toBe(plain.result.diagnostics!.hopIndex);
    expect(raced.result.diagnostics!.chainDepth).toBe(plain.result.diagnostics!.chainDepth);
  });
});

// ------------------------------------------------------ 3. Abort races timeout
describe("abort racing the adapter timeout", () => {
  it("records the hops followed before a hung dial, exactly once", async () => {
    vi.useFakeTimers();
    const { urls, routes } = chain(4);
    const release: { fire: (() => void) | null } = { fire: null };
    // Hop 2 hangs; the 15s timer and the caller abort then race each other.
    routes[urls[2]!] = () =>
      new Promise<Response>((_resolve, reject) => {
        release.fire = () => reject(new DOMException("The operation was aborted.", "AbortError"));
      });
    serveChain(routes);

    const controller = new AbortController();
    const pending = fetchSource(urls[0]!, { signal: controller.signal });

    // Let the first two hops settle before the clock jumps.
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(15_000);
    controller.abort();
    release.fire?.();

    const result = await pending;
    const events = redirectHopEvents(MISSION, urls[0]!, result.hops);

    expect(result.ok).toBe(false);
    expectExactlyOnce(events, 2);
    expect(events.every((e) => e.name === REDIRECT_FOLLOWED_EVENT)).toBe(true);
    expect(result.diagnostics!.hopIndex).toBeNull();
    expect(result.diagnostics!.chainDepth).toBe(2);
  });

  it("emits no audit events when the very first dial times out with an abort", async () => {
    vi.useFakeTimers();
    const release: { fire: (() => void) | null } = { fire: null };
    serveChain({
      "https://slow.example/p": () =>
        new Promise<Response>((_resolve, reject) => {
          release.fire = () => reject(new DOMException("The operation was aborted.", "AbortError"));
        }),
    });

    const controller = new AbortController();
    const pending = fetchSource("https://slow.example/p", { signal: controller.signal });
    await vi.advanceTimersByTimeAsync(0);
    controller.abort();
    await vi.advanceTimersByTimeAsync(15_000);
    release.fire?.();

    const result = await pending;
    expect(result.hops).toHaveLength(0);
    expect(redirectHopEvents(MISSION, "https://slow.example/p", result.hops)).toEqual([]);
    expect(result.diagnostics!.hopIndex).toBeNull();
    expect(result.diagnostics!.chainDepth).toBe(0);
  });
});

// ------------------------------------------- 4. Audit is stable across replays
describe("audit stability under repeated races", () => {
  it("produces byte-identical trails across repeated identical races", async () => {
    const run = async () => {
      const { urls, routes } = chain(4);
      const controller = new AbortController();
      routes[urls[2]!] = () => {
        controller.abort();
        throw new TypeError("fetch failed");
      };
      serveChain(routes);
      const out = await auditFor(urls[0]!, controller.signal);
      vi.restoreAllMocks();
      return out;
    };

    const first = await run();
    const second = await run();
    const third = await run();

    expect(second.events).toEqual(first.events);
    expect(third.events).toEqual(first.events);
    expect([first, second, third].map((r) => r.result.diagnostics!.chainDepth)).toEqual([2, 2, 2]);
  });
});
