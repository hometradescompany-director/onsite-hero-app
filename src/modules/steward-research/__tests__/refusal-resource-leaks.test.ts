// Steward Research — resource-leak tests for refused redirect handling.
//
// A refusal that is correct on the wire can still be wrong in the process:
// a response left un-terminated holds its connection open, an uncleared
// timeout keeps the operation alive past its own conclusion, and a stream
// whose cancellation is never awaited leaves a listener attached to a body
// nobody will ever read.
//
// Each response served here is a tracked resource: it knows whether its
// stream was pulled, cancelled, or abandoned, and it registers an abort
// listener on the operation's signal so listener release is observable. The
// invariant every case asserts is the same — once `fetchSource` returns,
// nothing is still open, still scheduled, or still listening.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  closeStream,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

interface TrackedStream {
  url: string;
  /** True once the body has been cancelled. */
  cancelled: boolean;
  /** True once the body has been fully read to completion. */
  drained: boolean;
  /** Abort listeners still attached to the operation signal for this response. */
  listeners: number;
}

interface Leaks {
  streams: TrackedStream[];
  signals: AbortSignal[];
  /** Listener add/remove ledger across all signals. */
  listenerBalance: number;
}

/**
 * A response whose body is a real ReadableStream we can observe. Creating it
 * models a socket: it stays "open" until the stream is cancelled or drained.
 */
function trackedResponse(
  leaks: Leaks,
  url: string,
  signal: AbortSignal | null | undefined,
  body: string,
  init: ResponseInit,
): Response {
  const tracked: TrackedStream = { url, cancelled: false, drained: false, listeners: 0 };
  leaks.streams.push(tracked);

  // A transport attaches an abort listener for the lifetime of the response.
  const onAbort = () => {};
  if (signal) {
    tracked.listeners += 1;
    leaks.listenerBalance += 1;
    signal.addEventListener("abort", onAbort);
  }
  const release = () => {
    if (signal && tracked.listeners > 0) {
      signal.removeEventListener("abort", onAbort);
      tracked.listeners -= 1;
      leaks.listenerBalance -= 1;
    }
  };

  // Pull-driven so both terminal outcomes are observable: `cancel` fires when
  // the body is torn down, and the second `pull` fires only when a consumer
  // has read the body all the way to completion.
  let sent = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (!sent) {
        sent = true;
        controller.enqueue(new TextEncoder().encode(body));
        return;
      }
      controller.close();
      tracked.drained = true;
      release();
    },
    cancel() {
      tracked.cancelled = true;
      release();
    },
  });

  return new Response(stream, init);
}

const redirectTo = (location: string, status = 302): ResponseInit => ({
  status,
  headers: { location, "content-type": "text/html" },
});

const okInit: ResponseInit = { status: 200, headers: { "content-type": "text/html" } };

type Route = { kind: "redirect"; location: string; status?: number } | { kind: "ok"; body?: string };

function serveTracked(
  routes: Record<string, Route>,
  dns: (name: string) => string[] = () => [],
): Leaks {
  const leaks: Leaks = { streams: [], signals: [], listenerBalance: 0 };

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) leaks.signals.push(signal);
    if (signal?.aborted) return Promise.reject(signal.reason ?? new Error("aborted"));

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    if (route.kind === "redirect") {
      return Promise.resolve(
        trackedResponse(leaks, url, signal, "<html>redirecting</html>", redirectTo(route.location, route.status)),
      );
    }
    return Promise.resolve(
      trackedResponse(leaks, url, signal, route.body ?? "<html><title>Report</title></html>", okInit),
    );
  });

  return leaks;
}

/** No response is left open: every stream was either cancelled or drained. */
function expectNoOpenStreams(leaks: Leaks) {
  const open = leaks.streams.filter((s) => !s.cancelled && !s.drained);
  expect(open.map((s) => s.url)).toEqual([]);
}

/** No abort listener remains attached to any operation signal. */
function expectNoDanglingListeners(leaks: Leaks) {
  expect(leaks.listenerBalance).toBe(0);
  expect(leaks.streams.filter((s) => s.listeners > 0).map((s) => s.url)).toEqual([]);
}

/** Nothing is still scheduled on the operation's behalf. */
function expectNoPendingTimers() {
  expect(vi.getTimerCount()).toBe(0);
}

// ------------------------------------------------- 1. Refusals leave nothing open
describe("refused redirects leave no open sockets or dangling listeners", () => {
  const cases: Array<{ name: string; location: string; match: RegExp }> = [
    { name: "an internal-domain hop", location: "https://vault.internal/keys", match: /refused/i },
    { name: "a loopback IP-literal hop", location: "http://127.0.0.1:9000/metrics", match: /refused/i },
    { name: "a link-local hop", location: "http://169.254.169.254/latest/meta-data", match: /refused/i },
    { name: "an https→http downgrade hop", location: "http://mirror.example/plain", match: /downgrade/i },
    { name: "a hop with no Location header", location: "", match: /refused/i },
  ];

  for (const { name, location, match } of cases) {
    it(`closes every stream and releases every listener for ${name}`, async () => {
      const leaks = serveTracked({
        "https://a.example/start": location
          ? { kind: "redirect", location }
          : { kind: "redirect", location: "" },
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.refused).toBe(true);
      expect(result.error).toMatch(match);
      // The redirect response that triggered the refusal is torn down.
      expect(leaks.streams).toHaveLength(1);
      expect(leaks.streams[0].cancelled).toBe(true);
      expectNoOpenStreams(leaks);
      expectNoDanglingListeners(leaks);
      // The signal is aborted with the refusal, and nothing is still attached.
      const signal = leaks.signals.find((s) => s.aborted);
      expect(isRetrievalRefusal(signal?.reason)).toBe(true);
    });
  }

  it("closes every intermediate hop as well as the refused one", async () => {
    const leaks = serveTracked({
      "https://a.example/start": { kind: "redirect", location: "https://b.example/mid" },
      "https://b.example/mid": { kind: "redirect", location: "https://c.example/next" },
      "https://c.example/next": { kind: "redirect", location: "http://10.0.0.5/internal" },
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.refused).toBe(true);
    expect(leaks.streams).toHaveLength(3);
    expect(leaks.streams.every((s) => s.cancelled)).toBe(true);
    expect(leaks.streams.some((s) => s.drained)).toBe(false);
    expectNoOpenStreams(leaks);
    expectNoDanglingListeners(leaks);
  });

  it("closes every hop when the redirect budget is exceeded", async () => {
    const routes: Record<string, Route> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 2; i++) {
      routes[`https://h${i}.example/x`] = { kind: "redirect", location: `https://h${i + 1}.example/x` };
    }
    const leaks = serveTracked(routes);

    const result = await fetchSource("https://h0.example/x");

    expect(result.error).toMatch(/more than/i);
    expect(leaks.streams).toHaveLength(MAX_REDIRECTS + 1);
    expectNoOpenStreams(leaks);
    expectNoDanglingListeners(leaks);
  });

  it("closes the hop refused by a rebinding DNS answer", async () => {
    const leaks = serveTracked(
      {
        "https://a.example/start": { kind: "redirect", location: "https://rebind.example/data" },
        "https://rebind.example/data": { kind: "ok" },
      },
      (name) => (name === "rebind.example" ? ["127.0.0.1"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://a.example/start");

    expect(result.error).toMatch(/private address/i);
    // Only the origin response ever existed, and it is closed.
    expect(leaks.streams.map((s) => s.url)).toEqual(["https://a.example/start"]);
    expectNoOpenStreams(leaks);
    expectNoDanglingListeners(leaks);
  });
});

// ------------------------------------------------- 2. Timers
describe("refused redirects leave no dangling timers", () => {
  it("clears the retrieval timeout when a hop is refused", async () => {
    vi.useFakeTimers();
    const leaks = serveTracked({
      "https://a.example/start": { kind: "redirect", location: "https://vault.internal/keys" },
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.refused).toBe(true);
    expectNoPendingTimers();
    expectNoOpenStreams(leaks);
  });

  it("clears the DoH lookup timeout on the refusing hop", async () => {
    vi.useFakeTimers();
    const leaks = serveTracked(
      {
        "https://a.example/start": { kind: "redirect", location: "https://rebind.example/data" },
      },
      (name) => (name === "rebind.example" ? ["10.0.0.9"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://a.example/start");

    expect(result.error).toMatch(/private address/i);
    // Both the retrieval timeout and every A/AAAA lookup timeout are cleared.
    expectNoPendingTimers();
    expectNoDanglingListeners(leaks);
  });

  it("clears timers on a successful chain too, so refusal is not the only clean path", async () => {
    vi.useFakeTimers();
    const leaks = serveTracked({
      "https://a.example/start": { kind: "redirect", location: "https://b.example/final" },
      "https://b.example/final": { kind: "ok" },
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(true);
    expectNoPendingTimers();
    // Intermediate cancelled, final drained by the read — nothing left open.
    expectNoOpenStreams(leaks);
    expectNoDanglingListeners(leaks);
  });
});

// ------------------------------------------------- 3. Teardown is idempotent
describe("stream teardown is safe to repeat", () => {
  it("cancels once and tolerates repeated closeStream calls", async () => {
    let cancels = 0;
    const res = new Response(
      new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(new TextEncoder().encode("x"));
          c.close();
        },
        cancel() {
          cancels += 1;
        },
      }),
    );

    closeStream(res);
    closeStream(res);
    closeStream(res);
    await Promise.resolve();

    expect(cancels).toBe(1);
  });

  it("never throws on a null, bodyless, or already-consumed response", async () => {
    const consumed = new Response("hello");
    await consumed.text();

    expect(() => closeStream(null)).not.toThrow();
    expect(() => closeStream(undefined)).not.toThrow();
    expect(() => closeStream(new Response(null, { status: 204 }))).not.toThrow();
    expect(() => closeStream(consumed)).not.toThrow();
  });

  it("leaves a locked body alone rather than fighting the reader", async () => {
    let cancels = 0;
    const res = new Response(
      new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(new TextEncoder().encode("x"));
          c.close();
        },
        cancel() {
          cancels += 1;
        },
      }),
    );
    const reader = res.body!.getReader();

    expect(() => closeStream(res)).not.toThrow();
    expect(cancels).toBe(0);

    await reader.cancel();
    expect(cancels).toBe(1);
  });
});
