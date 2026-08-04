// Steward Research — abortion raised *while a response body is being read*.
//
// Earlier abort suites fire the caller signal in the quiet gap between hops.
// This suite fires it from inside a live body stream: the source's `pull`
// callback aborts the caller's controller mid-read, exactly as a hung upstream
// would when the operator cancels. The chain is already several hops deep, so
// the adapter is holding open sockets, buffered headers and a resolved next
// target when abortion lands.
//
// The claim is unchanged and absolute:
//
//   once the signal fires, no further header, no further body byte and no
//   further dial reach the wire.
//
// A second claim covers intermediate hops: a redirect body is never evidence,
// so the adapter must cancel it without pulling a single chunk. The streams
// below use a zero-high-water-mark strategy so `pull` runs only when something
// genuinely reads — an eager buffer would mask exactly the bug we care about.
import { describe, it, expect, vi, afterEach } from "vitest";

import { fetchSource, isRetrievalRefusal } from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface WireFrame {
  url: string;
  headerCount: number;
  bodyBytes: number;
}

interface Wire {
  frames: WireFrame[];
  dials: string[];
  signals: AbortSignal[];
  frozen: boolean;
  frozenAt: { frames: number; headers: number; bytes: number } | null;
  /** Chunks actually pulled out of an intermediate redirect body. */
  redirectChunksRead: string[];
  cancelled: string[];
  totalHeaders: () => number;
  totalBytes: () => number;
}

function headerCountOf(init?: RequestInit): number {
  if (!init?.headers) return 0;
  return Array.from(new Headers(init.headers as HeadersInit).keys()).length;
}

function bodyBytesOf(init?: RequestInit): number {
  const body = init?.body;
  if (body === undefined || body === null) return 0;
  if (typeof body === "string") return new TextEncoder().encode(body).length;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  return 1;
}

/** Nothing is queued until a reader asks for it. */
const lazy = () => new CountQueuingStrategy({ highWaterMark: 0 });

type Route = (wire: Wire, signal: AbortSignal | null) => Response;

/**
 * A redirect whose body is a live, lazily-pulled stream. Any chunk that lands
 * in `redirectChunksRead` is a chunk the adapter should never have asked for.
 */
function streamingRedirect(wire: Wire, url: string, location: string, status = 302): Response {
  const encoder = new TextEncoder();
  const chunk = `<html>redirect body for ${url}</html>`;
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        wire.redirectChunksRead.push(chunk);
        controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
      cancel() {
        wire.cancelled.push(url);
      },
    },
    lazy(),
  );
  return new Response(body, { status, headers: { location, "content-type": "text/html" } });
}

/**
 * A 200 response whose body aborts the caller partway through the read. The
 * stream then errors with the operation's own abort reason, which is what a
 * real transport does when its signal fires mid-stream.
 */
function abortingBody(
  signal: AbortSignal | null,
  onAbort: () => void,
  opts: { chunksBefore?: number } = {},
): Response {
  const encoder = new TextEncoder();
  const before = opts.chunksBefore ?? 1;
  let emitted = 0;
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (emitted < before) {
          emitted++;
          controller.enqueue(encoder.encode("<html><title>partial</title>"));
          return;
        }
        onAbort();
        controller.error(signal?.reason ?? new Error("aborted mid-read"));
      },
    },
    lazy(),
  );
  return new Response(body, { status: 200, headers: { "content-type": "text/html" } });
}

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

function makeWire(routes: Record<string, Route>): Wire {
  const wire: Wire = {
    frames: [],
    dials: [],
    signals: [],
    frozen: false,
    frozenAt: null,
    redirectChunksRead: [],
    cancelled: [],
    totalHeaders: () => wire.frames.reduce((n, f) => n + f.headerCount, 0),
    totalBytes: () => wire.frames.reduce((n, f) => n + f.bodyBytes, 0),
  };

  const trip = () => {
    if (wire.frozen) return;
    wire.frozen = true;
    wire.frozenAt = {
      frames: wire.frames.length,
      headers: wire.totalHeaders(),
      bytes: wire.totalBytes(),
    };
  };

  const watched = new Set<AbortSignal>();

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) {
      wire.signals.push(signal);
      if (!watched.has(signal)) {
        watched.add(signal);
        signal.addEventListener("abort", trip, { once: true });
      }
    }

    if (url.startsWith("https://dns.google/resolve")) {
      return new Response(JSON.stringify({}), { status: 200 });
    }

    wire.dials.push(url);
    if (signal?.aborted) trip();
    // The frozen operation may not write; an unrelated operation on its own
    // (unaborted) signal is untouched.
    if (wire.frozen && signal?.aborted) {
      throw signal.reason ?? new Error("wire frozen");
    }

    wire.frames.push({ url, headerCount: headerCountOf(init), bodyBytes: bodyBytesOf(init) });
    const route = routes[url];
    if (!route) return new Response("no route", { status: 404 });
    return route(wire, signal);
  });

  return wire;
}

function appDials(wire: Wire): string[] {
  return wire.dials.filter((u) => !u.startsWith("https://dns.google"));
}

function expectPinned(wire: Wire) {
  expect(wire.frozenAt).not.toBeNull();
  expect(wire.frames).toHaveLength(wire.frozenAt!.frames);
  expect(wire.totalHeaders()).toBe(wire.frozenAt!.headers);
  expect(wire.totalBytes()).toBe(wire.frozenAt!.bytes);
}

const hopUrl = (i: number) => `https://hop${i}.example/x`;

/** hops 0..depth-2 redirect onward; the last hop serves `last`. */
function chainRoutes(depth: number, last: Route): Record<string, Route> {
  const routes: Record<string, Route> = {};
  for (let i = 0; i < depth - 1; i++) {
    routes[hopUrl(i)] = (w) => streamingRedirect(w, hopUrl(i), hopUrl(i + 1));
  }
  routes[hopUrl(depth - 1)] = last;
  return routes;
}

// -------------------------------------- 1. Abort fired from inside a body read
describe("abort raised during a response body read stops the operation", () => {
  for (const depth of [1, 2, 4]) {
    it(`freezes the wire after ${depth} hop(s) when the body aborts mid-read`, async () => {
      const controller = new AbortController();
      const wire = makeWire(
        chainRoutes(depth, (_w, signal) => abortingBody(signal, () => controller.abort())),
      );

      const result = await fetchSource(hopUrl(0), { signal: controller.signal });

      expect(result.ok).toBe(false);
      expect(result.text).toBeNull();
      expect(result.bytes).toBe(0);
      expect(result.hash).toBeNull();
      expect(wire.frozen).toBe(true);
      expect(result.latch?.state).toBe("frozen");
      // Exactly the hops that were dialled before abortion; not one more.
      expect(appDials(wire)).toEqual(Array.from({ length: depth }, (_, i) => hopUrl(i)));
      expectPinned(wire);
    });
  }

  it("reports the abortion as a structured caller refusal", async () => {
    const controller = new AbortController();
    const wire = makeWire(
      chainRoutes(3, (_w, signal) => abortingBody(signal, () => controller.abort())),
    );

    const result = await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(result.refused).toBe(true);
    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(result.diagnostics?.stage).toBe("transport");
    const aborted = wire.signals.find((s) => s.aborted);
    expect(aborted).toBeDefined();
    expect(isRetrievalRefusal(aborted!.reason)).toBe(true);
    expect(aborted!.reason.code).toBe("caller_aborted");
  });

  it("keeps partially read bytes out of the returned evidence", async () => {
    const controller = new AbortController();
    makeWire(
      chainRoutes(2, (_w, signal) =>
        abortingBody(signal, () => controller.abort(), { chunksBefore: 3 }),
      ),
    );

    const result = await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(result.text).toBeNull();
    expect(result.hash).toBeNull();
    expect(JSON.stringify(result)).not.toContain("partial");
  });
});

// -------------------------------------- 2. No additional dials afterwards
describe("no additional dials follow a body-read abortion", () => {
  it("never dials a hop beyond the aborted one", async () => {
    const controller = new AbortController();
    const routes = chainRoutes(3, (_w, signal) => abortingBody(signal, () => controller.abort()));
    // A tempting fallback target that must never be reached.
    routes["https://hop3.example/x"] = () => ok("SHOULD NEVER BE SERVED");
    const wire = makeWire(routes);

    const result = await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(appDials(wire)).not.toContain("https://hop3.example/x");
    expect(JSON.stringify(result)).not.toContain("SHOULD NEVER BE SERVED");
  });

  it("stays quiescent after the promise settles", async () => {
    const controller = new AbortController();
    const wire = makeWire(
      chainRoutes(3, (_w, signal) => abortingBody(signal, () => controller.abort())),
    );

    await fetchSource(hopUrl(0), { signal: controller.signal });
    const settled = {
      dials: wire.dials.length,
      headers: wire.totalHeaders(),
      bytes: wire.totalBytes(),
    };

    // Drain every microtask and timer callback the runtime may have queued.
    await new Promise((r) => setTimeout(r, 10));

    expect(wire.dials).toHaveLength(settled.dials);
    expect(wire.totalHeaders()).toBe(settled.headers);
    expect(wire.totalBytes()).toBe(settled.bytes);
    expectPinned(wire);
  });
});

// -------------------------------------- 3. Redirect bodies are never read
describe("intermediate redirect bodies are cancelled, never pulled", () => {
  it("reads zero chunks from any redirect body in an aborted chain", async () => {
    const controller = new AbortController();
    const wire = makeWire(
      chainRoutes(4, (_w, signal) => abortingBody(signal, () => controller.abort())),
    );

    await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(wire.redirectChunksRead).toEqual([]);
    expect(wire.cancelled).toEqual([hopUrl(0), hopUrl(1), hopUrl(2)]);
  });

  it("carries no redirect body content into the returned result", async () => {
    const controller = new AbortController();
    makeWire(chainRoutes(3, (_w, signal) => abortingBody(signal, () => controller.abort())));

    const result = await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(JSON.stringify(result)).not.toContain("redirect body for");
  });
});

// -------------------------------------- 4. Concurrency isolation
describe("a body-read abortion freezes only its own operation", () => {
  it("lets an unrelated concurrent retrieval finish normally", async () => {
    const controller = new AbortController();
    const routes = chainRoutes(2, (_w, signal) => abortingBody(signal, () => controller.abort()));
    routes["https://other.example/doc"] = () => ok("<html><title>Other</title></html>");
    const wire = makeWire(routes);

    const [aborted, healthy] = await Promise.all([
      fetchSource(hopUrl(0), { signal: controller.signal }),
      fetchSource("https://other.example/doc"),
    ]);

    expect(aborted.ok).toBe(false);
    expect(healthy.ok).toBe(true);
    expect(healthy.refused).toBeUndefined();
    expect(healthy.hash).toBeTruthy();
    expect(wire.frames.some((f) => f.url === "https://other.example/doc")).toBe(true);
  });
});
