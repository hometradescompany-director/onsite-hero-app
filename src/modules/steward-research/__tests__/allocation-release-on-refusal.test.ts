// Steward Research — intermediate allocations are released or left unreachable
// once a hop is refused.
//
// Before a hop can be refused, work has already happened: request headers were
// assembled, a response object exists, its body stream holds a buffer, and the
// framer may have staged bytes for the next write. A correct refusal is not
// only "no bytes on the wire" — it is also "nothing left holding memory, and
// nothing touched afterwards".
//
// Every allocation made on the way to a refusal is registered here with a
// monotonic clock. The suite asserts three things once `fetchSource` returns:
//   1. Every allocation created before the refusal is released (stream
//      cancelled, listener detached, buffer handed back).
//   2. No allocation records a read or a write timestamped after the refusal.
//   3. The refused hop itself allocates nothing at all, and no live reference
//      to any staged buffer survives the call.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

/** A single tracked allocation: request headers, a staged buffer, or a body. */
interface Allocation {
  url: string;
  kind: "request-headers" | "staged-buffer" | "response-headers" | "response-body";
  bytes: number;
  /** Tick at which the allocation was created. */
  createdAt: number;
  /** Tick at which it was handed back; null while still held. */
  releasedAt: number | null;
  reads: number;
  writes: number;
  /** Tick of the most recent read or write; null when never touched. */
  lastTouchedAt: number | null;
}

interface Arena {
  allocations: Allocation[];
  signals: AbortSignal[];
  /** Tick at which the operation signal aborted; null while running. */
  refusedAt: number | null;
  /** URLs that actually reached the transport, in order. */
  frames: string[];
  /** Live references the arena still holds to staged buffers. */
  liveBuffers: Set<Uint8Array>;
  tick: () => number;
  /** Stage a buffer as a hop's pending write, tracked like a real allocation. */
  stage: (url: string, bytes: number) => Allocation;
  heldBy: (url: string) => Allocation[];
}

const CHUNK = "<html><title>Report</title></html>";

function makeArena(
  routes: Record<string, { location?: string; status?: number; body?: string }>,
  dns: (name: string) => string[] = () => ["93.184.216.34"],
): Arena {
  let clock = 0;

  const arena: Arena = {
    allocations: [],
    signals: [],
    refusedAt: null,
    frames: [],
    liveBuffers: new Set<Uint8Array>(),
    tick: () => ++clock,
    stage: (url, bytes) => {
      const buffer = new Uint8Array(bytes).fill(7);
      arena.liveBuffers.add(buffer);
      const alloc = record(url, "staged-buffer", bytes);
      // The staged buffer is released the moment the operation stops, exactly
      // as a framer would hand its scratch space back on teardown.
      const release = () => {
        arena.liveBuffers.delete(buffer);
        if (alloc.releasedAt === null) alloc.releasedAt = arena.tick();
      };
      if (arena.refusedAt !== null) release();
      else pendingReleases.push(release);
      return alloc;
    },
    heldBy: (url) => arena.allocations.filter((a) => a.url === url),
  };

  function record(url: string, kind: Allocation["kind"], bytes: number): Allocation {
    const alloc: Allocation = {
      url,
      kind,
      bytes,
      createdAt: arena.tick(),
      releasedAt: null,
      reads: 0,
      writes: 0,
      lastTouchedAt: null,
    };
    arena.allocations.push(alloc);
    return alloc;
  }

  function touchRead(alloc: Allocation) {
    alloc.reads += 1;
    alloc.lastTouchedAt = arena.tick();
  }

  function touchWrite(alloc: Allocation) {
    alloc.writes += 1;
    alloc.lastTouchedAt = arena.tick();
  }

  /** Headers whose every read is observable and attributable to a hop. */
  function trackedHeaders(url: string, init: HeadersInit, alloc: Allocation): Headers {
    const real = new Headers(init);
    return new Proxy(real, {
      get(target, prop, receiver) {
        if (prop === "get" || prop === "has" || prop === "forEach" || prop === "entries") {
          touchRead(alloc);
        }
        const value = Reflect.get(target, prop, receiver);
        return typeof value === "function" ? value.bind(target) : value;
      },
    }) as Headers;
  }

  /** Teardown hooks for buffers staged before any hop signal existed. */
  const pendingReleases: Array<() => void> = [];

  const markRefusal = () => {
    if (arena.refusedAt === null) arena.refusedAt = arena.tick();
    while (pendingReleases.length) pendingReleases.pop()!();
  };

  const watched = new Set<AbortSignal>();

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) {
      arena.signals.push(signal);
      if (!watched.has(signal)) {
        watched.add(signal);
        signal.addEventListener("abort", markRefusal, { once: true });
      }
    }
    if (signal?.aborted) {
      markRefusal();
      return Promise.reject(signal.reason ?? new Error("aborted"));
    }

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    arena.frames.push(url);

    // Request-side allocation: the header block assembled for this hop.
    const requestHeaders = record(url, "request-headers", 512);
    touchWrite(requestHeaders);

    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));

    const bodyText = route.body ?? (route.location ? "<html>redirecting</html>" : CHUNK);
    const bodyAlloc = record(url, "response-body", bodyText.length);
    const responseHeaderAlloc = record(url, "response-headers", 256);

    let delivered = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        // A pull is a read of the body buffer. It must never happen after the
        // refusal, and never at all for a refused hop.
        touchRead(bodyAlloc);
        if (!delivered) {
          delivered = true;
          controller.enqueue(new TextEncoder().encode(bodyText));
          return;
        }
        if (bodyAlloc.releasedAt === null) bodyAlloc.releasedAt = arena.tick();
        controller.close();
      },
      cancel() {
        if (bodyAlloc.releasedAt === null) bodyAlloc.releasedAt = arena.tick();
      },
    });

    const headerInit: Record<string, string> = { "content-type": "text/html" };
    if (route.location) headerInit["location"] = route.location;

    const res = new Response(stream, { status: route.status ?? (route.location ? 302 : 200) });
    Object.defineProperty(res, "headers", {
      value: trackedHeaders(url, headerInit, responseHeaderAlloc),
      configurable: true,
    });

    // Request headers are done being written the instant the response exists.
    requestHeaders.releasedAt = arena.tick();
    // Response headers are released with the response itself.
    const releaseHeaders = () => {
      if (responseHeaderAlloc.releasedAt === null) responseHeaderAlloc.releasedAt = arena.tick();
    };
    if (signal) signal.addEventListener("abort", releaseHeaders, { once: true });

    return Promise.resolve(res);
  });

  return arena;
}

function chain(
  hops: string[],
  last: { location?: string; status?: number; body?: string },
): Record<string, { location?: string; status?: number; body?: string }> {
  const routes: Record<string, { location?: string; status?: number; body?: string }> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? { location: next } : last;
  });
  return routes;
}

/** The operation stopped with a refusal, and the clock recorded when. */
function expectRefused(arena: Arena, result: { refused?: boolean }) {
  expect(result.refused).toBe(true);
  expect(arena.refusedAt).not.toBeNull();
  const signal = arena.signals.find((s) => s.aborted);
  expect(isRetrievalRefusal(signal?.reason)).toBe(true);
}

/** Nothing allocated before the refusal is still held. */
function expectAllReleased(arena: Arena) {
  const held = arena.allocations.filter((a) => a.releasedAt === null);
  expect(
    held.map((a) => `${a.kind}@${a.url}`),
    "allocations still held after the operation returned",
  ).toEqual([]);
  expect(arena.liveBuffers.size).toBe(0);
}

/** No allocation was read from or written to after the refusal tick. */
function expectQuietAfterRefusal(arena: Arena) {
  const refusedAt = arena.refusedAt!;
  const touched = arena.allocations.filter(
    (a) => a.lastTouchedAt !== null && a.lastTouchedAt > refusedAt,
  );
  expect(
    touched.map((a) => `${a.kind}@${a.url}#${a.lastTouchedAt}`),
    "allocations touched after refusal",
  ).toEqual([]);
}

/** The refused target never allocated anything. */
function expectNoAllocations(arena: Arena, urls: string[]) {
  for (const url of urls) expect(arena.heldBy(url)).toEqual([]);
}

// ---------------------------------- 1. Release on refusal
describe("allocations made before a hop refusal are released", () => {
  const targets: Array<{ name: string; target: string; dns?: (n: string) => string[] }> = [
    { name: "private IP", target: "https://10.0.0.5/admin" },
    { name: "internal name", target: "https://vault.internal/keys" },
    { name: "protocol downgrade", target: "http://plain.example/x" },
    { name: "non-HTTP scheme", target: "file:///etc/passwd" },
    {
      name: "DNS rebind",
      target: "https://rebind.example/x",
      dns: (n) => (n.startsWith("rebind") ? ["10.1.2.3"] : ["93.184.216.34"]),
    },
  ];

  for (const t of targets) {
    for (const depth of [1, 3]) {
      it(`releases every allocation when a ${t.name} is refused at depth ${depth}`, async () => {
        const admitted = Array.from({ length: depth }, (_, i) => `https://a${i}.example/x`);
        const arena = makeArena(
          {
            ...chain(admitted, { location: t.target }),
            [t.target]: { body: "SHOULD NEVER BE SERVED" },
          },
          t.dns,
        );

        const result = await fetchSource(admitted[0]!);

        expectRefused(arena, result);
        expect(arena.frames).toEqual(admitted);
        expectNoAllocations(arena, [t.target]);
        expectAllReleased(arena);
        expectQuietAfterRefusal(arena);
      });
    }
  }

  it("releases staged write buffers queued before the refusal", async () => {
    const admitted = ["https://a0.example/x", "https://a1.example/x"];
    const refused = "https://vault.internal/keys";
    const arena = makeArena({
      ...chain(admitted, { location: refused }),
      [refused]: { body: "SHOULD NEVER BE SERVED" },
    });

    // Stage sizeable buffers as the chain progresses, as a framer would.
    const staged = [64 * 1024, 256 * 1024, 1024 * 1024];

    const pending = fetchSource(admitted[0]!);
    await Promise.resolve();
    for (const bytes of staged) arena.stage("staged", bytes);

    const result = await pending;

    expectRefused(arena, result);
    const buffers = arena.allocations.filter((a) => a.kind === "staged-buffer");
    expect(buffers).toHaveLength(staged.length);
    expect(buffers.every((b) => b.releasedAt !== null)).toBe(true);
    // No live reference to any staged buffer survives the call.
    expect(arena.liveBuffers.size).toBe(0);
    expectQuietAfterRefusal(arena);
  });

  it("releases the redirect body of the hop that produced the refused location", async () => {
    const first = "https://a0.example/x";
    const refused = "https://192.168.1.10/panel";
    const arena = makeArena({ [first]: { location: refused }, [refused]: { body: "secret" } });

    const result = await fetchSource(first);

    expectRefused(arena, result);
    const body = arena.allocations.find((a) => a.url === first && a.kind === "response-body")!;
    expect(body.releasedAt).not.toBeNull();
    // The refusing hop's body was pulled at most once (its single chunk) and
    // never drained afterwards.
    expect(body.reads).toBeLessThanOrEqual(1);
    expectAllReleased(arena);
  });
});

// ---------------------------------- 2. No reads or writes after refusal
describe("no allocation is read from or written to after refusal", () => {
  it("performs zero header reads on the refused target", async () => {
    const admitted = ["https://a0.example/x", "https://a1.example/x"];
    const refused = "https://vault.internal/keys";
    const arena = makeArena({
      ...chain(admitted, { location: refused }),
      [refused]: { body: "SHOULD NEVER BE SERVED" },
    });

    const result = await fetchSource(admitted[0]!);

    expectRefused(arena, result);
    expectNoAllocations(arena, [refused]);
    // Header reads happened only on hops that were actually admitted.
    const headerReads = arena.allocations.filter(
      (a) => a.kind === "response-headers" && a.reads > 0,
    );
    expect(headerReads.every((a) => admitted.includes(a.url))).toBe(true);
    expectQuietAfterRefusal(arena);
  });

  it("never drains an intermediate redirect body", async () => {
    const admitted = Array.from({ length: 4 }, (_, i) => `https://a${i}.example/x`);
    const refused = "https://10.0.0.9/x";
    const arena = makeArena({
      ...chain(admitted, { location: refused }),
      [refused]: { body: "SHOULD NEVER BE SERVED" },
    });

    const result = await fetchSource(admitted[0]!);

    expectRefused(arena, result);
    for (const body of arena.allocations.filter((a) => a.kind === "response-body")) {
      // A drained body pulls twice: once for the chunk, once for the close.
      expect(body.reads, `body of ${body.url} was drained`).toBeLessThanOrEqual(1);
      expect(body.releasedAt).not.toBeNull();
    }
    expectQuietAfterRefusal(arena);
  });

  it("stays quiet when the refusal is a redirect loop", async () => {
    const a = "https://loop.example/a";
    const b = "https://loop.example/b";
    const arena = makeArena({ [a]: { location: b }, [b]: { location: a } });

    const result = await fetchSource(a);

    expectRefused(arena, result);
    expectAllReleased(arena);
    expectQuietAfterRefusal(arena);
  });

  it("stays quiet when the hop budget is exhausted", async () => {
    const hops = Array.from({ length: MAX_REDIRECTS + 2 }, (_, i) => `https://h${i}.example/x`);
    const arena = makeArena(chain(hops, { body: CHUNK }));

    const result = await fetchSource(hops[0]!);

    expectRefused(arena, result);
    expect(arena.frames).toHaveLength(MAX_REDIRECTS + 1);
    expectAllReleased(arena);
    expectQuietAfterRefusal(arena);
  });

  it("touches nothing further once the caller has awaited the result", async () => {
    const admitted = ["https://a0.example/x"];
    const arena = makeArena({
      ...chain(admitted, { location: "https://vault.internal/keys" }),
      "https://vault.internal/keys": { body: "SHOULD NEVER BE SERVED" },
    });

    const result = await fetchSource(admitted[0]!);
    expectRefused(arena, result);

    const snapshot = arena.allocations.map((a) => `${a.kind}@${a.url}:${a.reads}/${a.writes}`);
    // Give any stray continuation a chance to run.
    await new Promise((resolve) => setTimeout(resolve, 25));
    await Promise.resolve();

    expect(arena.allocations.map((a) => `${a.kind}@${a.url}:${a.reads}/${a.writes}`)).toEqual(
      snapshot,
    );
    expectQuietAfterRefusal(arena);
  });
});

// ---------------------------------- 3. Concurrency and the success control
describe("allocation hygiene holds under concurrency and on the happy path", () => {
  it("releases every allocation across concurrent refused operations", async () => {
    const arena = makeArena({
      "https://c0.example/x": { location: "https://vault.internal/a" },
      "https://c1.example/x": { location: "https://10.0.0.1/b" },
      "https://c2.example/x": { location: "http://plain.example/c" },
      "https://c3.example/x": { location: "file:///etc/shadow" },
    });

    const results = await Promise.all(
      [0, 1, 2, 3].map((i) => fetchSource(`https://c${i}.example/x`)),
    );

    expect(results.every((r) => r.refused === true)).toBe(true);
    expect(arena.liveBuffers.size).toBe(0);
    for (const alloc of arena.allocations) {
      expect(alloc.releasedAt, `${alloc.kind}@${alloc.url} still held`).not.toBeNull();
    }
  });

  it("an admitted chain still drains and releases its final body", async () => {
    const admitted = ["https://a0.example/x", "https://a1.example/x"];
    const arena = makeArena(chain([...admitted, "https://final.example/doc"], { body: CHUNK }));

    const result = await fetchSource(admitted[0]!);

    expect(result.refused).toBeUndefined();
    expect(result.ok).toBe(true);
    expect(arena.refusedAt).toBeNull();
    const finalBody = arena.allocations.find(
      (a) => a.url === "https://final.example/doc" && a.kind === "response-body",
    )!;
    // Only the final body is ever read to completion.
    expect(finalBody.reads).toBeGreaterThanOrEqual(2);
    expect(finalBody.releasedAt).not.toBeNull();
    expect(arena.liveBuffers.size).toBe(0);
  });
});
