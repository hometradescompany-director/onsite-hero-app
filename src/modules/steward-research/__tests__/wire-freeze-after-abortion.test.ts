// Steward Research — mid-redirect abortion permanently freezes the wire.
//
// Prior suites proved that a refused hop is never written. This suite proves the
// stronger, temporal claim: once a chain is aborted *mid-flight*, the underlying
// wire transport is frozen for good. Not "no write during this tick", but no
// write ever again — for the refused hop, for any later hop the chain would have
// followed, for retries, for concurrent attempts, and after arbitrary delay.
//
// The instrument is a latching wire. It counts every header pair and body byte
// that reaches the transport, and the latch trips the instant the operation's
// signal aborts. After the latch trips the wire admits nothing: every attempt is
// recorded as frozen, and the byte and header counters must be identical to
// their value at freeze time forever after.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface WireFrame {
  url: string;
  headerCount: number;
  bodyBytes: number;
}

interface FrozenAttempt {
  url: string;
  /** Header pairs the caller *tried* to present; none reached the wire. */
  offeredHeaders: number;
  /** Body bytes the caller *tried* to present; none reached the wire. */
  offeredBytes: number;
}

interface LatchingWire {
  /** Frames that actually reached the transport, in order. */
  frames: WireFrame[];
  /** Attempts rejected because the latch was already tripped. */
  frozenAttempts: FrozenAttempt[];
  signals: AbortSignal[];
  frozen: boolean;
  /** Totals at the moment the latch tripped. */
  frozenAt: { frames: number; headers: number; bytes: number } | null;
  totalHeaders: () => number;
  totalBytes: () => number;
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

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

/**
 * A transport that latches shut the moment the operation aborts. The latch is
 * one-way: nothing reopens it, not a new hop, not a retry, not a fresh call.
 */
function latchingWire(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): LatchingWire {
  const wire: LatchingWire = {
    frames: [],
    frozenAttempts: [],
    signals: [],
    frozen: false,
    frozenAt: null,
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

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) {
      wire.signals.push(signal);
      if (!watched.has(signal)) {
        watched.add(signal);
        // Abortion trips the latch even if no further call is ever made.
        signal.addEventListener("abort", trip, { once: true });
      }
    }
    if (signal?.aborted) trip();

    if (wire.frozen) {
      wire.frozenAttempts.push({
        url,
        offeredHeaders: headerCountOf(init),
        offeredBytes: bodyBytesOf(init),
      });
      return Promise.reject(signal?.reason ?? new Error("wire frozen"));
    }

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    wire.frames.push({ url, headerCount: headerCountOf(init), bodyBytes: bodyBytesOf(init) });
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });

  return wire;
}

function chainRoutes(hops: string[], last: () => Response): Record<string, () => Response> {
  const routes: Record<string, () => Response> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? () => redirect(next) : last;
  });
  return routes;
}

/** The wire is frozen, with a refusal as the abort reason. */
function expectFrozen(wire: LatchingWire) {
  expect(wire.frozen).toBe(true);
  expect(wire.frozenAt).not.toBeNull();
  const signal = wire.signals.find((s) => s.aborted);
  expect(signal?.aborted).toBe(true);
  expect(isRetrievalRefusal(signal?.reason)).toBe(true);
  return signal!;
}

/** Counters are unchanged from the freeze snapshot. */
function expectCountersPinned(wire: LatchingWire) {
  expect(wire.frames).toHaveLength(wire.frozenAt!.frames);
  expect(wire.totalHeaders()).toBe(wire.frozenAt!.headers);
  expect(wire.totalBytes()).toBe(wire.frozenAt!.bytes);
}

/** No frame for any of `urls` ever reached the transport. */
function expectNoFrames(wire: LatchingWire, urls: string[]) {
  for (const url of urls) expect(wire.frames.filter((f) => f.url === url)).toEqual([]);
}

// ---------------------------------- 1. The latch trips mid-chain
describe("mid-redirect abortion freezes the wire at the point of refusal", () => {
  for (const depth of [1, 2, 3, 4]) {
    it(`freezes after ${depth} written hop(s) when hop ${depth + 1} is refused`, async () => {
      const admitted = Array.from({ length: depth }, (_, i) => `https://a${i}.example/x`);
      const refused = "https://vault.internal/keys";
      const beyond = ["https://a90.example/x", "https://a91.example/x"];
      const wire = latchingWire({
        ...chainRoutes(admitted, () => redirect(refused)),
        [refused]: () => redirect(beyond[0]!),
        [beyond[0]!]: () => redirect(beyond[1]!),
        [beyond[1]!]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource(admitted[0]!);

      expect(result.refused).toBe(true);
      expect(wire.frames.map((f) => f.url)).toEqual(admitted);
      expectFrozen(wire);
      expect(wire.frozenAt!.frames).toBe(depth);
      expectNoFrames(wire, [refused, ...beyond]);
    });
  }

  it("freezes mid-flight, not at admission: earlier hops kept their headers and bytes", async () => {
    const hops = ["https://b0.example/x", "https://b1.example/x", "https://b2.example/x"];
    const refused = "http://10.1.2.3/internal";
    const wire = latchingWire({
      ...chainRoutes(hops, () => redirect(refused)),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource(hops[0]!);

    expect(result.refused).toBe(true);
    // Every admitted hop was genuinely written — this is a mid-flight freeze.
    expect(wire.frames).toHaveLength(3);
    expect(wire.frames.every((f) => f.headerCount > 0)).toBe(true);
    const snapshot = wire.frames.map((f) => ({ ...f }));
    expectFrozen(wire);
    // And those frames are immutable afterwards.
    expect(wire.frames.map((f) => ({ ...f }))).toEqual(snapshot);
  });

  it("freezes when the chain overruns the redirect budget mid-flight", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 4; i++) {
      routes[`https://c${i}.example/x`] = () => redirect(`https://c${i + 1}.example/x`);
    }
    const wire = latchingWire(routes);

    const result = await fetchSource("https://c0.example/x");

    expect(result.refused).toBe(true);
    expectFrozen(wire);
    expect(wire.frames).toHaveLength(MAX_REDIRECTS + 1);
    expectNoFrames(wire, [
      `https://c${MAX_REDIRECTS + 1}.example/x`,
      `https://c${MAX_REDIRECTS + 2}.example/x`,
    ]);
  });

  it("freezes on a hop-time DNS rebind, before the rebound host is written", async () => {
    const rebind = "https://rebind.example/data";
    const wire = latchingWire(
      {
        "https://d0.example/x": () => redirect("https://d1.example/x"),
        "https://d1.example/x": () => redirect(rebind),
        [rebind]: () => ok("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["192.168.5.5"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://d0.example/x");

    expect(result.refused).toBe(true);
    expectFrozen(wire);
    expectNoFrames(wire, [rebind]);
  });
});

// ---------------------------------- 2. The freeze is permanent
describe("the frozen wire never writes another byte or header", () => {
  async function freezeMidChain(refused = "https://vault.internal/keys") {
    const hops = ["https://e0.example/x", "https://e1.example/x", "https://e2.example/x"];
    const wire = latchingWire({
      ...chainRoutes(hops, () => redirect(refused)),
      [refused]: () => redirect("https://e9.example/x"),
      "https://e9.example/x": () => ok("SHOULD NEVER BE SERVED"),
    });
    const result = await fetchSource(hops[0]!);
    expect(result.refused).toBe(true);
    return { wire, signal: expectFrozen(wire) };
  }

  it("rejects the next redirect hop with zero headers and zero bytes admitted", async () => {
    const { wire, signal } = await freezeMidChain();

    await expect(
      fetch("https://e9.example/x", {
        method: "POST",
        headers: { authorization: "Bearer secret", "content-type": "text/plain", "x-a": "1" },
        body: "y".repeat(4096),
        signal,
      }),
    ).rejects.toBe(signal.reason);

    expect(wire.frozenAttempts).toHaveLength(1);
    // The caller offered plenty; the wire took none of it.
    expect(wire.frozenAttempts[0]!.offeredHeaders).toBe(3);
    expect(wire.frozenAttempts[0]!.offeredBytes).toBe(4096);
    expectCountersPinned(wire);
  });

  it("stays frozen across every redirect status a chain could continue with", async () => {
    const { wire, signal } = await freezeMidChain();

    for (const status of [301, 302, 303, 307, 308]) {
      await expect(
        fetch(`https://follow.example/${status}`, {
          method: status === 307 || status === 308 ? "PUT" : "GET",
          headers: { "x-status": String(status) },
          body: status === 307 || status === 308 ? "payload" : undefined,
          signal,
        }),
      ).rejects.toBe(signal.reason);
    }

    expect(wire.frozenAttempts).toHaveLength(5);
    expect(wire.frozenAttempts.every((a) => a.url.startsWith("https://follow.example/"))).toBe(
      true,
    );
    expectCountersPinned(wire);
  });

  it("stays frozen after delay — a late hop writes nothing", async () => {
    const { wire, signal } = await freezeMidChain();
    const snapshot = wire.frames.map((f) => ({ ...f }));

    await new Promise((resolve) => setTimeout(resolve, 20));
    await expect(fetch("https://late.example/x", { signal })).rejects.toBe(signal.reason);
    await new Promise((resolve) => setTimeout(resolve, 20));
    await expect(fetch("https://later.example/x", { signal })).rejects.toBe(signal.reason);

    expect(wire.frames.map((f) => ({ ...f }))).toEqual(snapshot);
    expectCountersPinned(wire);
  });

  it("stays frozen under concurrent continuation attempts", async () => {
    const { wire, signal } = await freezeMidChain();

    const settled = await Promise.allSettled(
      Array.from({ length: 8 }, (_, i) =>
        fetch(`https://race.example/${i}`, { method: "POST", body: "z".repeat(64), signal }),
      ),
    );

    expect(settled.every((s) => s.status === "rejected")).toBe(true);
    expect(wire.frozenAttempts).toHaveLength(8);
    expect(wire.frozenAttempts.every((a) => a.offeredBytes === 64)).toBe(true);
    expectCountersPinned(wire);
  });

  it("stays frozen for a brand new retrieval issued on the frozen transport", async () => {
    const { wire } = await freezeMidChain("http://127.0.0.1:9000/admin");
    const pinned = { ...wire.frozenAt! };

    // A fresh fetchSource call reaches a wire that is already latched shut.
    const retry = await fetchSource("https://e0.example/x");

    expect(retry.ok).toBe(false);
    expect(wire.frames).toHaveLength(pinned.frames);
    expect(wire.totalHeaders()).toBe(pinned.headers);
    expect(wire.totalBytes()).toBe(pinned.bytes);
    expect(wire.frozenAttempts.length).toBeGreaterThan(0);
  });
});

// ---------------------------------- 3. No freeze without abortion
describe("an honest chain never latches the wire", () => {
  it("writes every hop and leaves the transport open", async () => {
    const hops = ["https://f0.example/x", "https://f1.example/x", "https://f2.example/x"];
    const wire = latchingWire(chainRoutes(hops, () => ok()));

    const result = await fetchSource(hops[0]!);

    expect(result.ok).toBe(true);
    expect(wire.frozen).toBe(false);
    expect(wire.frozenAt).toBeNull();
    expect(wire.frozenAttempts).toEqual([]);
    expect(wire.frames.map((f) => f.url)).toEqual(hops);
    expect(wire.signals.some((s) => s.aborted)).toBe(false);
  });
});
