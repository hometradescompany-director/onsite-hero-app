// Steward Research — abortion raised *while a redirect body is being handled*.
//
// Earlier abort suites fire the caller signal between hops, in the quiet gap
// before the next dial. This suite fires it from inside the redirect response
// body itself: the stream's `pull` or `cancel` callback aborts the caller's
// controller. That is the most hostile timing available to a remote server —
// the operation is mid-teardown of hop N when abortion lands, and hop N+1 has
// already been resolved and admitted.
//
// The claim is unchanged and absolute:
//
//   once the signal fires, no further header, no further body byte and no
//   further dial reach the wire.
//
// A redirect body is never evidence, so the second claim is that its bytes are
// never pulled into the adapter either: a refused/aborted chain reads zero
// chunks from an intermediate body.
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
  /** Chunks the adapter actually pulled out of an intermediate redirect body. */
  chunksRead: string[];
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

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/**
 * A redirect response whose body is a live stream. `onPull` runs when the
 * adapter (or anything else) asks for the first chunk; `onCancel` runs when the
 * body is destroyed. Either hook is a legal place for a caller to abort.
 */
function streamingRedirect(
  wire: Wire,
  url: string,
  location: string,
  hooks: { onPull?: () => void; onCancel?: () => void; status?: number } = {},
): Response {
  const encoder = new TextEncoder();
  const chunk = `<html>redirect body for ${url}</html>`;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      hooks.onPull?.();
      wire.chunksRead.push(chunk);
      controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
    cancel() {
      wire.cancelled.push(url);
      hooks.onCancel?.();
    },
  });
  return new Response(body, {
    status: hooks.status ?? 302,
    headers: { location, "content-type": "text/html" },
  });
}

function makeWire(
  routes: Record<string, (wire: Wire) => Response>,
  opts: { dns?: (name: string) => string[] } = {},
): Wire {
  const dns = opts.dns ?? (() => []);
  const wire: Wire = {
    frames: [],
    dials: [],
    signals: [],
    frozen: false,
    frozenAt: null,
    chunksRead: [],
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
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      return new Response(
        JSON.stringify(addresses.length ? { Answer: addresses.map((data) => ({ type: 1, data })) } : {}),
        { status: 200 },
      );
    }

    wire.dials.push(url);
    if (signal?.aborted) trip();
    if (wire.frozen && signal?.aborted) {
      // A frozen wire accepts nothing from the aborted operation: not a
      // header, not a byte. Unrelated operations keep their own signal.
      throw signal?.reason ?? new Error("wire frozen");
    }

    wire.frames.push({ url, headerCount: headerCountOf(init), bodyBytes: bodyBytesOf(init) });
    const route = routes[url];
    if (!route) return new Response("no route", { status: 404 });
    return route(wire);
  });

  return wire;
}

function expectPinned(wire: Wire) {
  expect(wire.frozenAt).not.toBeNull();
  expect(wire.frames).toHaveLength(wire.frozenAt!.frames);
  expect(wire.totalHeaders()).toBe(wire.frozenAt!.headers);
  expect(wire.totalBytes()).toBe(wire.frozenAt!.bytes);
}

const hopUrl = (i: number) => `https://hop${i}.example/x`;

// ------------------------------------------------- 1. Abort from the body stream
describe("caller abort raised from inside a redirect body stops the chain", () => {
  for (const cut of [0, 1, 2]) {
    it(`writes exactly ${cut + 1} hop(s) when hop ${cut}'s body aborts`, async () => {
      const controller = new AbortController();
      const routes: Record<string, (w: Wire) => Response> = {};
      for (let i = 0; i < 4; i++) {
        routes[hopUrl(i)] = (w) =>
          streamingRedirect(w, hopUrl(i), hopUrl(i + 1), {
            onCancel: i === cut ? () => controller.abort() : undefined,
            onPull: i === cut ? () => controller.abort() : undefined,
          });
      }
      routes[hopUrl(4)] = () => ok();

      const wire = makeWire(routes);
      const result = await fetchSource(hopUrl(0), { signal: controller.signal });

      expect(result.ok).toBe(false);
      expect(result.refused).toBe(true);
      // Every hop up to and including the aborting one was written; nothing after.
      expect(wire.frames.map((f) => f.url)).toEqual(
        Array.from({ length: cut + 1 }, (_, i) => hopUrl(i)),
      );
      for (let i = cut + 1; i <= 4; i++) {
        expect(wire.frames.some((f) => f.url === hopUrl(i))).toBe(false);
      }
      expect(wire.frozen).toBe(true);
      expectPinned(wire);
    });
  }

  it("reports the abortion as a structured caller refusal", async () => {
    const controller = new AbortController();
    const wire = makeWire({
      [hopUrl(0)]: (w) =>
        streamingRedirect(w, hopUrl(0), hopUrl(1), { onCancel: () => controller.abort() }),
      [hopUrl(1)]: () => ok(),
    });

    const result = await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(result.refused).toBe(true);
    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(result.diagnostics?.stage).toBe("transport");
    expect(result.text).toBeNull();
    expect(result.bytes).toBe(0);
    expect(result.hash).toBeNull();
    expect(result.latch?.state).toBe("frozen");
    const aborted = wire.signals.find((s) => s.aborted);
    expect(isRetrievalRefusal(aborted!.reason)).toBe(true);
  });
});

// ------------------------------------------------- 2. No additional dials
describe("no additional dials are issued after a body-read abortion", () => {
  it("never dials the already-resolved next hop", async () => {
    const controller = new AbortController();
    const wire = makeWire({
      [hopUrl(0)]: (w) =>
        streamingRedirect(w, hopUrl(0), hopUrl(1), { onCancel: () => controller.abort() }),
      [hopUrl(1)]: (w) => streamingRedirect(w, hopUrl(1), hopUrl(2)),
      [hopUrl(2)]: () => ok(),
    });

    await fetchSource(hopUrl(0), { signal: controller.signal });

    const appDials = wire.dials.filter((u) => !u.startsWith("https://dns.google"));
    expect(appDials).toEqual([hopUrl(0)]);
  });

  it("stays quiescent after the promise settles", async () => {
    const controller = new AbortController();
    const wire = makeWire({
      [hopUrl(0)]: (w) =>
        streamingRedirect(w, hopUrl(0), hopUrl(1), { onCancel: () => controller.abort() }),
      [hopUrl(1)]: () => ok(),
    });

    await fetchSource(hopUrl(0), { signal: controller.signal });
    const after = { dials: wire.dials.length, headers: wire.totalHeaders(), bytes: wire.totalBytes() };

    // Let every microtask and timer callback the runtime may have queued run.
    await new Promise((r) => setTimeout(r, 10));

    expect(wire.dials).toHaveLength(after.dials);
    expect(wire.totalHeaders()).toBe(after.headers);
    expect(wire.totalBytes()).toBe(after.bytes);
  });
});

// ------------------------------------------------- 3. Redirect bodies are never evidence
describe("an aborted chain reads no bytes from the redirect body", () => {
  it("cancels the intermediate body without pulling a chunk", async () => {
    const controller = new AbortController();
    const wire = makeWire({
      [hopUrl(0)]: (w) =>
        streamingRedirect(w, hopUrl(0), hopUrl(1), { onCancel: () => controller.abort() }),
      [hopUrl(1)]: () => ok(),
    });

    const result = await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(wire.chunksRead).toEqual([]);
    expect(wire.cancelled).toContain(hopUrl(0));
    expect(result.text).toBeNull();
  });

  it("carries no redirect body content into the returned result", async () => {
    const controller = new AbortController();
    makeWire({
      [hopUrl(0)]: (w) =>
        streamingRedirect(w, hopUrl(0), hopUrl(1), { onCancel: () => controller.abort() }),
      [hopUrl(1)]: () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource(hopUrl(0), { signal: controller.signal });

    expect(JSON.stringify(result)).not.toContain("SHOULD NEVER BE SERVED");
    expect(JSON.stringify(result)).not.toContain("redirect body for");
  });
});

// ------------------------------------------------- 4. Concurrency isolation
describe("a body-read abortion freezes only its own operation", () => {
  it("lets an unrelated concurrent retrieval finish normally", async () => {
    const controller = new AbortController();
    const wire = makeWire({
      [hopUrl(0)]: (w) =>
        streamingRedirect(w, hopUrl(0), hopUrl(1), { onCancel: () => controller.abort() }),
      [hopUrl(1)]: () => ok(),
      "https://other.example/doc": () => ok("<html><title>Other</title></html>"),
    });

    const [aborted, healthy] = await Promise.all([
      fetchSource(hopUrl(0), { signal: controller.signal }),
      fetchSource("https://other.example/doc"),
    ]);

    expect(aborted.refused).toBe(true);
    expect(healthy.refused).toBeUndefined();
    expect(healthy.ok).toBe(true);
    expect(healthy.hash).toBeTruthy();
    expect(wire.frames.some((f) => f.url === "https://other.example/doc")).toBe(true);
  });
});
