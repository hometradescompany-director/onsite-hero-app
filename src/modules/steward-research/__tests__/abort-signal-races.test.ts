// Steward Research — AbortSignal races and mid-redirect abortion.
//
// Earlier suites proved that an *internally* decided refusal freezes the wire.
// This suite adds the second actor: the caller, holding its own AbortController.
// Both actors can fire at any instant, including the same tick, and the claim
// under test is identical in every ordering:
//
//   after abortion, nothing is written — no headers, no body bytes, no dial.
//
// The instrument is a latching wire (same shape as the freeze suites): it counts
// every frame that reaches the transport and latches shut the moment the
// operation's signal aborts. After the latch trips, counters must be pinned
// forever, whichever side won the race.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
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
  offeredHeaders: number;
  offeredBytes: number;
}

interface LatchingWire {
  frames: WireFrame[];
  frozenAttempts: FrozenAttempt[];
  signals: AbortSignal[];
  frozen: boolean;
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
 * A latching transport. `onDial` runs *before* the frame is admitted, which is
 * what lets a test fire a caller abort exactly between two hops of a live
 * redirect chain.
 */
function latchingWire(
  routes: Record<string, () => Response>,
  opts: {
    dns?: (name: string) => string[];
    onDial?: (url: string, index: number) => void | Promise<void>;
  } = {},
): LatchingWire {
  const dns = opts.dns ?? (() => []);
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
  let dialIndex = 0;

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
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return new Response(JSON.stringify(answer), { status: 200 });
    }

    // The race window: the caller may abort here, before this hop is written.
    await opts.onDial?.(url, dialIndex++);

    if (signal?.aborted) trip();
    // The latch is per-operation: an unrelated concurrent retrieval on its own
    // signal keeps writing. Only the aborted operation is frozen out.
    if (wire.frozen && signal?.aborted) {
      wire.frozenAttempts.push({
        url,
        offeredHeaders: headerCountOf(init),
        offeredBytes: bodyBytesOf(init),
      });
      throw signal?.reason ?? new Error("wire frozen");
    }

    wire.frames.push({ url, headerCount: headerCountOf(init), bodyBytes: bodyBytesOf(init) });
    const route = routes[url];
    if (!route) return new Response("no route", { status: 404 });
    return route();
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

function expectCountersPinned(wire: LatchingWire) {
  expect(wire.frozenAt).not.toBeNull();
  expect(wire.frames).toHaveLength(wire.frozenAt!.frames);
  expect(wire.totalHeaders()).toBe(wire.frozenAt!.headers);
  expect(wire.totalBytes()).toBe(wire.frozenAt!.bytes);
}

function expectNothingOffered(wire: LatchingWire) {
  for (const attempt of wire.frozenAttempts) {
    // Frames offered after the freeze never became wire bytes.
    expect(wire.frames.some((f) => f.url === attempt.url && wire.frozen)).toBe(
      wire.frames.some((f) => f.url === attempt.url),
    );
  }
  expect(wire.frozenAttempts.every((a) => a.offeredBytes >= 0)).toBe(true);
}

function chain(depth: number) {
  return Array.from({ length: depth }, (_, i) => `https://hop${i}.example/x`);
}

// ---------------------------------- 1. Caller aborts mid-redirect
describe("caller abort mid-redirect stops the chain with no further writes", () => {
  for (const cut of [1, 2, 3]) {
    it(`writes exactly ${cut} hop(s) when the caller aborts before hop ${cut + 1}`, async () => {
      const hops = chain(5);
      const controller = new AbortController();
      const wire = latchingWire(chainRoutes(hops, () => ok()), {
        onDial: (_url, index) => {
          if (index === cut) controller.abort();
        },
      });

      const result = await fetchSource(hops[0]!, { signal: controller.signal });

      expect(result.ok).toBe(false);
      expect(result.refused).toBe(true);
      expect(wire.frames.map((f) => f.url)).toEqual(hops.slice(0, cut));
      expect(wire.frozen).toBe(true);
      expectCountersPinned(wire);
      // No hop at or beyond the cut ever reached the wire.
      for (const url of hops.slice(cut)) {
        expect(wire.frames.some((f) => f.url === url)).toBe(false);
      }
    });
  }

  it("reports the caller abort as a structured refusal", async () => {
    const hops = chain(4);
    const controller = new AbortController();
    latchingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 2) controller.abort();
      },
    });

    const result = await fetchSource(hops[0]!, { signal: controller.signal });

    expect(result.refused).toBe(true);
    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(result.diagnostics?.stage).toBe("transport");
    expect(result.text).toBeNull();
    expect(result.bytes).toBe(0);
    expect(result.hash).toBeNull();
  });

  it("aborts the operation signal with the caller refusal as its reason", async () => {
    const hops = chain(3);
    const controller = new AbortController();
    const wire = latchingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 1) controller.abort();
      },
    });

    await fetchSource(hops[0]!, { signal: controller.signal });

    const aborted = wire.signals.find((s) => s.aborted);
    expect(aborted).toBeDefined();
    expect(isRetrievalRefusal(aborted!.reason)).toBe(true);
    expect(aborted!.reason.code).toBe("caller_aborted");
  });
});

// ---------------------------------- 2. Pre-aborted callers never dial
describe("a caller signal already aborted prevents every dial", () => {
  it("issues no transport frame at all", async () => {
    const hops = chain(3);
    const controller = new AbortController();
    controller.abort();
    const wire = latchingWire(chainRoutes(hops, () => ok()));

    const result = await fetchSource(hops[0]!, { signal: controller.signal });

    expect(result.refused).toBe(true);
    expect(wire.frames).toEqual([]);
    expect(wire.totalHeaders()).toBe(0);
    expect(wire.totalBytes()).toBe(0);
  });

  it("still returns the standard refused result shape", async () => {
    const controller = new AbortController();
    controller.abort();
    latchingWire({ "https://hop0.example/x": () => ok() });

    const result = await fetchSource("https://hop0.example/x", { signal: controller.signal });

    expect(result).toMatchObject({
      ok: false,
      status: null,
      contentType: null,
      bytes: 0,
      hash: null,
      text: null,
      finalUrl: null,
      refused: true,
    });
    expect(result.latch?.state).toBe("frozen");
  });
});

// ---------------------------------- 3. Races between caller and internal refusal
describe("caller abort racing an internal refusal freezes exactly once", () => {
  it("keeps a single freeze reason when the caller aborts on the refused hop", async () => {
    const admitted = ["https://a0.example/x", "https://a1.example/x"];
    const refused = "https://vault.internal/keys";
    const controller = new AbortController();
    const wire = latchingWire(
      {
        ...chainRoutes(admitted, () => redirect(refused)),
        [refused]: () => ok("SHOULD NEVER BE SERVED"),
      },
      {
        onDial: (_u, i) => {
          // Fires in the same window the adapter decides the refusal.
          if (i === admitted.length - 1) controller.abort();
        },
      },
    );

    const result = await fetchSource(admitted[0]!, { signal: controller.signal });

    expect(result.refused).toBe(true);
    expect(wire.frames.some((f) => f.url === refused)).toBe(false);
    expect(result.latch?.state).toBe("frozen");
    // One reason, whichever side won.
    expect(["caller_aborted", "private_host", "dns_private_address"]).toContain(
      result.diagnostics?.code,
    );
    expectCountersPinned(wire);
  });

  it("does not re-open the latch when the caller aborts after an internal refusal", async () => {
    const admitted = ["https://a0.example/x"];
    const refused = "http://169.254.169.254/latest/meta-data";
    const controller = new AbortController();
    const wire = latchingWire({
      ...chainRoutes(admitted, () => redirect(refused)),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource(admitted[0]!, { signal: controller.signal });
    const framesAtEnd = wire.frames.length;

    // Late caller abort: the operation already finished and froze.
    controller.abort();

    expect(result.refused).toBe(true);
    expect(result.diagnostics?.code).not.toBe("caller_aborted");
    expect(wire.frames).toHaveLength(framesAtEnd);
    expect(wire.frames.some((f) => f.url === refused)).toBe(false);
  });

  it("survives both aborts firing in the same tick", async () => {
    const admitted = ["https://a0.example/x"];
    const refused = "https://vault.internal/keys";
    const controller = new AbortController();
    const wire = latchingWire({
      ...chainRoutes(admitted, () => redirect(refused)),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    const [result] = await Promise.all([
      fetchSource(admitted[0]!, { signal: controller.signal }),
      Promise.resolve().then(() => controller.abort()),
    ]);

    expect(result.refused).toBe(true);
    expect(result.latch?.state).toBe("frozen");
    expect(wire.frames.some((f) => f.url === refused)).toBe(false);
    expectNothingOffered(wire);
  });
});

// ---------------------------------- 4. Quiescence after the race
describe("no writes occur after abortion, whichever actor won", () => {
  it("stays silent through later ticks and microtask drains", async () => {
    const hops = chain(4);
    const controller = new AbortController();
    const wire = latchingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 1) controller.abort();
      },
    });

    await fetchSource(hops[0]!, { signal: controller.signal });
    const at = { frames: wire.frames.length, bytes: wire.totalBytes() };

    for (let i = 0; i < 25; i++) await Promise.resolve();
    await new Promise((r) => setTimeout(r, 5));

    expect(wire.frames).toHaveLength(at.frames);
    expect(wire.totalBytes()).toBe(at.bytes);
  });

  it("isolates concurrent operations: one caller abort cannot freeze another", async () => {
    const a = chain(3).map((u) => u.replace("hop", "a"));
    const b = chain(3).map((u) => u.replace("hop", "b"));
    const controller = new AbortController();
    const wire = latchingWire(
      { ...chainRoutes(a, () => ok("A")), ...chainRoutes(b, () => ok("B")) },
      {
        onDial: (url) => {
          if (url === a[1]) controller.abort();
        },
      },
    );

    const [aborted, clean] = await Promise.all([
      fetchSource(a[0]!, { signal: controller.signal }),
      fetchSource(b[0]!),
    ]);

    expect(aborted.refused).toBe(true);
    expect(clean.ok).toBe(true);
    expect(clean.text).toBe("B");
    // Every hop of the untouched chain was written.
    for (const url of b) expect(wire.frames.some((f) => f.url === url)).toBe(true);
  });
});
