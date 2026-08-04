// Steward Research — abortion raised while a REDIRECT response body is read.
//
// The sibling suite (`abort-during-redirect-body-read.test.ts`) fires the
// caller signal from inside the *terminal* 200 body. This one fires it from
// inside the body of an intermediate **redirect** response — the moment the
// adapter touches that body at all.
//
// The adapter never pulls a redirect body; it cancels it (`discardBody`) so the
// socket closes without a byte of unadmitted content entering the process. That
// cancellation is the only read-side interaction with a redirect body, and it
// happens in the narrowest possible window: the next hop has already been
// resolved and admitted, but not yet dialled. If a signal fires exactly there,
// the naive implementation still issues the pending dial.
//
// The claim under test is absolute:
//
//   when the signal fires during a redirect body read or teardown, no further
//   header, no further body byte and no further dial reach the wire — the
//   already-resolved next hop included.
//
// Streams use a zero-high-water-mark strategy so `pull` runs only if something
// genuinely reads; an eager buffer would hide the very bug this suite hunts.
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
  /** Chunks actually pulled out of a redirect body — must stay empty. */
  redirectChunksRead: string[];
  /** Redirect URLs whose body the adapter cancelled. */
  cancelled: string[];
  /** Dials the wire refused because the operation was already frozen. */
  blocked: string[];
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

interface RedirectBodyHooks {
  /** Fired the instant the adapter cancels the redirect body. */
  onCancel?: () => void;
  /** Fired if the adapter ever pulls the redirect body (it must not). */
  onPull?: () => void;
}

/**
 * A redirect whose body is a live, lazily-pulled stream with observable
 * read-side hooks. `onCancel` runs inside the stream's own cancel callback —
 * i.e. during the adapter's redirect body teardown.
 */
function streamingRedirect(
  wire: Wire,
  url: string,
  location: string,
  status = 302,
  hooks: RedirectBodyHooks = {},
): Response {
  const encoder = new TextEncoder();
  const chunk = `<html>redirect body for ${url}</html>`;
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        wire.redirectChunksRead.push(chunk);
        hooks.onPull?.();
        controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
      cancel() {
        wire.cancelled.push(url);
        hooks.onCancel?.();
      },
    },
    lazy(),
  );
  return new Response(body, { status, headers: { location, "content-type": "text/html" } });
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
    blocked: [],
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
    // A real transport writes nothing once the operation is cancelled: no
    // request line, no headers, no body bytes.
    if (signal?.aborted) {
      wire.blocked.push(url);
      throw signal.reason ?? new Error("wire frozen");
    }

    wire.frames.push({ url, headerCount: headerCountOf(init), bodyBytes: bodyBytesOf(init) });
    const route = routes[url];
    if (!route) return new Response("no route", { status: 404 });
    return route(wire, signal);
  });

  return wire;
}

const appDials = (wire: Wire) => wire.dials.filter((u) => !u.startsWith("https://dns.google"));

/** Nothing was framed onto the wire after the freeze point. */
function expectPinned(wire: Wire) {
  expect(wire.frozenAt).not.toBeNull();
  expect(wire.frames).toHaveLength(wire.frozenAt!.frames);
  expect(wire.totalHeaders()).toBe(wire.frozenAt!.headers);
  expect(wire.totalBytes()).toBe(wire.frozenAt!.bytes);
}

/** No redirect body ever yielded a chunk to anyone. */
function expectNoRedirectBytesRead(wire: Wire) {
  expect(wire.redirectChunksRead).toEqual([]);
}

const hopUrl = (i: number) => `https://hop${i}.example/x`;

/**
 * hops 0..depth-2 redirect onward; the last hop serves `last`.
 * `abortAt` names the hop whose redirect body teardown fires the abort.
 */
function chainRoutes(
  depth: number,
  last: Route,
  abortAt: number,
  abort: () => void,
): Record<string, Route> {
  const routes: Record<string, Route> = {};
  for (let i = 0; i < depth - 1; i++) {
    routes[hopUrl(i)] = (w) =>
      streamingRedirect(w, hopUrl(i), hopUrl(i + 1), 302, {
        onCancel: i === abortAt ? abort : undefined,
      });
  }
  routes[hopUrl(depth - 1)] = last;
  return routes;
}

// ---------------------------------- 1. Abort inside the redirect body teardown
describe("abort fired during a redirect body read stops the chain there", () => {
  for (const abortAt of [0, 1, 2]) {
    it(`freezes the wire when hop ${abortAt}'s redirect body teardown aborts`, async () => {
      const controller = new AbortController();
      const wire = makeWire(
        chainRoutes(5, () => ok("SHOULD NEVER BE SERVED"), abortAt, () => controller.abort()),
      );

      const result = await fetchSource(hopUrl(0), { signal: controller.signal });

      expect(result.ok).toBe(false);
      expect(result.text).toBeNull();
      expect(result.hash).toBeNull();
      expect(result.bytes).toBe(0);
      expect(wire.frozen).toBe(true);
      expect(result.latch?.state).toBe("frozen");
      expectNoRedirectBytesRead(wire);
      expectPinned(wire);
    });
  }

  it("writes no headers and no bytes for the hop that was already resolved", async () => {
    const controller = new AbortController();
    const wire = makeWire(
      chainRoutes(4, () => ok("SHOULD NEVER BE SERVED"), 1, () => controller.abort()),
    );

    await fetchSource(hopUrl(0), { signal: controller.signal });

    // Hops 0 and 1 were legitimately framed; hop 2 — resolved but not yet
    // dialled when the abort landed — contributed nothing at all.
    const framed = wire.frames.map((f) => f.url);
    expect(framed).toEqual([hopUrl(0), hopUrl(1)]);
    expect(wire.frames.every((f) => f.bodyBytes === 0)).toBe(true);
    expect(wire.totalBytes()).toBe(0);
    for (const url of [hopUrl(2), hopUrl(3)]) {
      expect(framed).not.toContain(url);
      expect(wire.frames.filter((f) => f.url === url).reduce((n, f) => n + f.headerCount, 0)).toBe(0);
    }
  });

  it("reports the abortion as a structured caller refusal", async () => {
    const controller = new AbortController();
    const wire = makeWire(
      chainRoutes(3, () => ok("SHOULD NEVER BE SERVED"), 0, () => controller.abort()),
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

  it("carries no redirect body content into the returned result", async () => {
    const controller = new AbortController();
    makeWire(chainRoutes(4, () => ok("SHOULD NEVER BE SERVED"), 1, () => controller.abort()));

    const result = await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(JSON.stringify(result)).not.toContain("redirect body for");
    expect(JSON.stringify(result)).not.toContain("SHOULD NEVER BE SERVED");
  });
});

// ---------------------------------------- 2. No additional dials, ever
describe("no additional dials follow a redirect-body abortion", () => {
  it("never dials the hop that the aborted redirect pointed at", async () => {
    const controller = new AbortController();
    const wire = makeWire(
      chainRoutes(5, () => ok("SHOULD NEVER BE SERVED"), 1, () => controller.abort()),
    );

    await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(appDials(wire)).toEqual([hopUrl(0), hopUrl(1)]);
    expect(appDials(wire)).not.toContain(hopUrl(2));
    expect(wire.blocked).toEqual([]);
  });

  it("ignores alternate targets advertised by the aborted redirect", async () => {
    const controller = new AbortController();
    const routes: Record<string, Route> = {
      [hopUrl(0)]: (w) =>
        streamingRedirect(w, hopUrl(0), hopUrl(1), 302, { onCancel: () => controller.abort() }),
      [hopUrl(1)]: () => ok("SHOULD NEVER BE SERVED"),
      "https://mirror.example/x": () => ok("SHOULD NEVER BE SERVED"),
      "https://fallback.example/x": () => ok("SHOULD NEVER BE SERVED"),
    };
    const wire = makeWire(routes);

    await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(appDials(wire)).toEqual([hopUrl(0)]);
    for (const alt of ["https://mirror.example/x", "https://fallback.example/x"]) {
      expect(wire.dials).not.toContain(alt);
    }
  });

  it("stays quiescent after the promise settles", async () => {
    const controller = new AbortController();
    const wire = makeWire(
      chainRoutes(4, () => ok("SHOULD NEVER BE SERVED"), 1, () => controller.abort()),
    );

    await fetchSource(hopUrl(0), { signal: controller.signal });
    const settled = {
      dials: wire.dials.length,
      headers: wire.totalHeaders(),
      bytes: wire.totalBytes(),
    };

    // Drain every microtask and timer callback the runtime may have queued.
    await new Promise((r) => setTimeout(r, 15));

    expect(wire.dials).toHaveLength(settled.dials);
    expect(wire.totalHeaders()).toBe(settled.headers);
    expect(wire.totalBytes()).toBe(settled.bytes);
    expectPinned(wire);
    expectNoRedirectBytesRead(wire);
  });

  it("refuses a manual retry on the frozen signal without touching the wire", async () => {
    const controller = new AbortController();
    const wire = makeWire(
      chainRoutes(3, () => ok("SHOULD NEVER BE SERVED"), 0, () => controller.abort()),
    );

    await fetchSource(hopUrl(0), { signal: controller.signal });
    const before = { frames: wire.frames.length, bytes: wire.totalBytes() };

    const retry = await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(retry.ok).toBe(false);
    expect(retry.refused).toBe(true);
    expect(wire.frames).toHaveLength(before.frames);
    expect(wire.totalBytes()).toBe(before.bytes);
  });
});

// ------------------------------- 3. The redirect body itself is never consumed
describe("redirect bodies are cancelled, never pulled, even under abortion", () => {
  it("pulls zero chunks from every redirect body in the chain", async () => {
    const controller = new AbortController();
    let pulled = 0;
    const routes: Record<string, Route> = {
      [hopUrl(0)]: (w) => streamingRedirect(w, hopUrl(0), hopUrl(1), 302, { onPull: () => pulled++ }),
      [hopUrl(1)]: (w) =>
        streamingRedirect(w, hopUrl(1), hopUrl(2), 307, {
          onPull: () => pulled++,
          onCancel: () => controller.abort(),
        }),
      [hopUrl(2)]: () => ok("SHOULD NEVER BE SERVED"),
    };
    const wire = makeWire(routes);

    await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(pulled).toBe(0);
    expectNoRedirectBytesRead(wire);
    // Both observed redirect bodies were torn down, in order.
    expect(wire.cancelled).toEqual([hopUrl(0), hopUrl(1)]);
  });

  it("tears down the redirect body exactly once", async () => {
    const controller = new AbortController();
    const wire = makeWire(
      chainRoutes(3, () => ok("SHOULD NEVER BE SERVED"), 0, () => controller.abort()),
    );

    await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(wire.cancelled.filter((u) => u === hopUrl(0))).toHaveLength(1);
  });
});

// ---------------------------------------------- 4. Concurrency isolation
describe("a redirect-body abortion freezes only its own operation", () => {
  it("lets an unrelated concurrent retrieval finish normally", async () => {
    const controller = new AbortController();
    const routes = chainRoutes(3, () => ok("SHOULD NEVER BE SERVED"), 0, () => controller.abort());
    routes["https://other.example/doc"] = () => ok("<html><title>Other</title></html>");
    const wire = makeWire(routes);

    const [aborted, healthy] = await Promise.all([
      fetchSource(hopUrl(0), { signal: controller.signal }),
      fetchSource("https://other.example/doc"),
    ]);

    expect(aborted.ok).toBe(false);
    expect(aborted.refused).toBe(true);
    expect(healthy.ok).toBe(true);
    expect(healthy.refused).toBeUndefined();
    expect(healthy.hash).toBeTruthy();
    expect(wire.frames.some((f) => f.url === "https://other.example/doc")).toBe(true);
  });
});
