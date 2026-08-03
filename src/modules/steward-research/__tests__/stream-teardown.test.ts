// Steward Research — redirect stream teardown tests.
//
// Aborting the controller states the intent to cancel; destroying the stream
// is the act. When a redirect hop is refused, the response object for that hop
// is already in hand, so its body must be explicitly cancelled: otherwise the
// connection stays open and bytes from a refused target can still arrive.
//
// Every case wires a real ReadableStream into the served response and asserts
// the stream was cancelled (and hence closed) by the time the refusal returns,
// alongside the AbortController firing.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  closeStream,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface StreamProbe {
  url: string;
  /** True once the adapter cancelled the body. */
  cancelled: boolean;
  /** Reason passed to cancel(), when any. */
  cancelReason: unknown;
  /** True if any chunk was pulled out of the stream. */
  pulled: boolean;
  response: Response;
}

interface Trace {
  calls: string[];
  probes: StreamProbe[];
  signals: AbortSignal[];
}

/**
 * Build a response whose body is a live stream we can observe. The stream only
 * yields when pulled, so `pulled` tells us whether anything was ever read.
 */
function streamingResponse(
  url: string,
  body: string,
  init: ResponseInit,
  trace: Trace,
): Response {
  const probe: StreamProbe = {
    url,
    cancelled: false,
    cancelReason: undefined,
    pulled: false,
    response: undefined as unknown as Response,
  };
  const stream = new ReadableStream<Uint8Array>({
    // No auto-start enqueue: a chunk is only produced when the consumer pulls
    // past the initial fill, which cancellation prevents.
    pull(controller) {
      probe.pulled = true;
      controller.enqueue(new TextEncoder().encode(body));
      controller.close();
    },
    cancel(reason) {
      probe.cancelled = true;
      probe.cancelReason = reason;
    },
  });
  const response = new Response(stream, init);
  probe.response = response;
  trace.probes.push(probe);
  return response;
}

const redirectTo = (location: string, status = 302) =>
  (url: string, trace: Trace) =>
    streamingResponse(url, "<html>redirecting</html>", {
      status,
      headers: { location, "content-type": "text/html" },
    }, trace);

const okPage = (body = "<html><title>Report</title></html>") =>
  (url: string, trace: Trace) =>
    streamingResponse(url, body, {
      status: 200,
      headers: { "content-type": "text/html" },
    }, trace);

type Route = (url: string, trace: Trace) => Response;

/** Serve a scripted chain of streaming responses. */
function serveStreams(
  routes: Record<string, Route>,
  dns: (name: string) => string[] = () => [],
): Trace {
  const trace: Trace = { calls: [], probes: [], signals: [] };
  vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }
    trace.calls.push(url);
    if (init?.signal) trace.signals.push(init.signal as AbortSignal);
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route(url, trace));
  });
  return trace;
}

const probeFor = (trace: Trace, url: string): StreamProbe => {
  const probe = trace.probes.find((p) => p.url === url);
  expect(probe, `no response was served for ${url}`).toBeDefined();
  return probe!;
};

/** A cancelled body is closed: it is unusable and yields nothing. */
async function expectStreamClosed(probe: StreamProbe) {
  expect(probe.cancelled).toBe(true);
  // Draining a cancelled body returns nothing rather than the served bytes.
  const drained = await probe.response.text().catch(() => "");
  expect(drained).toBe("");
}

// ------------------------------------ 1. Refused hops destroy their streams
describe("stream teardown: a refused redirect closes its own response stream", () => {
  const cases: Array<{ name: string; target: string; match: RegExp }> = [
    { name: "a private IP target", target: "http://10.0.0.7/internal", match: /refused/i },
    { name: "a loopback target", target: "http://127.0.0.1/admin", match: /refused/i },
    { name: "a metadata target", target: "http://169.254.169.254/latest/", match: /refused/i },
    { name: "an internal-domain target", target: "https://vault.internal/keys", match: /refused/i },
    { name: "an https-to-http downgrade", target: "http://a.example/plain", match: /downgrade/i },
    { name: "a non-http scheme", target: "file:///etc/passwd", match: /refused|http/i },
  ];

  for (const { name, target, match } of cases) {
    it(`destroys the redirect stream when refusing ${name}`, async () => {
      const trace = serveStreams({
        "https://a.example/start": redirectTo(target),
        [target]: okPage("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.ok).toBe(false);
      expect(result.error).toMatch(match);
      await expectStreamClosed(probeFor(trace, "https://a.example/start"));
      // The refused target was never contacted, so it has no stream at all.
      expect(trace.calls).toEqual(["https://a.example/start"]);
      expect(trace.signals[0]!.aborted).toBe(true);
    });
  }

  it("destroys the stream of a redirect carrying no Location header", async () => {
    const trace = serveStreams({
      "https://a.example/start": (url, t) =>
        streamingResponse(url, "body", { status: 302 }, t),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(false);
    await expectStreamClosed(probeFor(trace, "https://a.example/start"));
    expect(trace.signals[0]!.aborted).toBe(true);
  });

  it("destroys the looping hop's stream and leaves nothing open behind it", async () => {
    const trace = serveStreams({
      "https://a.example/one": redirectTo("https://a.example/two"),
      "https://a.example/two": redirectTo("https://a.example/one"),
    });

    const result = await fetchSource("https://a.example/one");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/loop/i);
    // Both hops were served; both streams are closed — the followed one on
    // admission of the next hop, the refused one on refusal.
    for (const probe of trace.probes) await expectStreamClosed(probe);
    expect(trace.signals[0]!.aborted).toBe(true);
  });

  it("destroys the stream of the hop that exhausts the redirect limit", async () => {
    const routes: Record<string, Route> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 2; i++) {
      routes[`https://a.example/h${i}`] = redirectTo(`https://a.example/h${i + 1}`);
    }
    const trace = serveStreams(routes);

    const result = await fetchSource("https://a.example/h0");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/more than/i);
    expect(trace.probes).toHaveLength(MAX_REDIRECTS + 1);
    for (const probe of trace.probes) await expectStreamClosed(probe);
  });

  it("destroys the stream when a hop rebinds to a private address", async () => {
    const trace = serveStreams(
      {
        "https://a.example/1": redirectTo("https://rebind.example/target"),
        "https://rebind.example/target": okPage("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["10.0.0.1"] : []),
    );

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/private address/i);
    await expectStreamClosed(probeFor(trace, "https://a.example/1"));
    expect(trace.calls).toEqual(["https://a.example/1"]);
  });
});

// -------------------------------- 2. Intermediate hops on honest chains
describe("stream teardown: followed hops do not leave streams open", () => {
  it("closes every intermediate redirect stream on a successful chain", async () => {
    const trace = serveStreams({
      "https://a.example/1": redirectTo("https://a.example/2", 301),
      "https://a.example/2": redirectTo("https://a.example/3", 307),
      "https://a.example/3": okPage(),
    });

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(true);
    // Intermediates are destroyed and were never read.
    await expectStreamClosed(probeFor(trace, "https://a.example/1"));
    await expectStreamClosed(probeFor(trace, "https://a.example/2"));
    // Only the terminal response is consumed as evidence.
    const final = probeFor(trace, "https://a.example/3");
    expect(final.cancelled).toBe(false);
    expect(final.pulled).toBe(true);
    expect(result.text).toContain("Report");
  });

  it("keeps the operation live: no abort fires on an honest chain", async () => {
    const trace = serveStreams({
      "https://a.example/1": redirectTo("https://a.example/2"),
      "https://a.example/2": okPage(),
    });

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(true);
    expect(trace.signals.every((s) => !s.aborted)).toBe(true);
  });
});

// --------------------------------------------- 3. closeStream is defensive
describe("closeStream: teardown never masks the original refusal", () => {
  it("ignores a null or bodyless response", () => {
    expect(() => closeStream(null)).not.toThrow();
    expect(() => closeStream(undefined)).not.toThrow();
    expect(() => closeStream(new Response(null, { status: 204 }))).not.toThrow();
  });

  it("leaves a locked body alone rather than throwing", () => {
    const res = new Response("body");
    const reader = res.body!.getReader();
    expect(res.body!.locked).toBe(true);
    expect(() => closeStream(res)).not.toThrow();
    reader.releaseLock();
  });

  it("swallows a stream that rejects on cancel", async () => {
    const stream = new ReadableStream({
      cancel() {
        throw new Error("cancel exploded");
      },
    });
    expect(() => closeStream(new Response(stream))).not.toThrow();
  });

  it("cancels an unread body exactly once and closes it", async () => {
    let cancels = 0;
    const stream = new ReadableStream({
      cancel() {
        cancels++;
      },
    });
    const res = new Response(stream);
    closeStream(res);
    closeStream(res);
    await Promise.resolve();
    expect(cancels).toBe(1);
  });
});
