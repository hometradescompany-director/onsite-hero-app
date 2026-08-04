// Steward Research — nothing reopens a frozen wire: not retries, not delayed
// callbacks, not connection timeouts.
//
// The freeze suites proved the transport latches shut at the moment of a
// mid-redirect abortion. This suite attacks the latch from the time dimension,
// which is where a real client leaks: the refusal happens now, but the code
// that writes was scheduled earlier and runs later.
//
// Three attack shapes:
//
//   Retries          — backoff loops that re-issue the refused hop, the whole
//                      chain, or a fresh retrieval, with growing attempt counts.
//   Delayed callbacks— setTimeout / setInterval / queueMicrotask / promise
//                      continuations queued *before* the freeze that fire after.
//   Connection timeouts
//                    — the operation's own timeout timer, and caller-side
//                      "connection stalled, resend it" handlers, firing long
//                      after the abortion.
//
// In every shape the wire's ledger must be identical to its freeze snapshot,
// and every attempt must be recorded as frozen and rejected with the refusal.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// --------------------------------------------------------------- the latch

interface WireFrame {
  url: string;
  headerCount: number;
  bodyBytes: number;
}

interface FrozenAttempt {
  url: string;
  offeredHeaders: number;
  offeredBytes: number;
  /** What scheduled this attempt, for readable failures. */
  origin: string;
}

interface LatchingWire {
  frames: WireFrame[];
  frozenAttempts: FrozenAttempt[];
  signals: AbortSignal[];
  operationSignal: AbortSignal | null;
  frozen: boolean;
  trips: number;
  frozenAt: { frames: number; headers: number; bytes: number } | null;
  totalHeaders: () => number;
  totalBytes: () => number;
}

const encoder = new TextEncoder();

function headerCountOf(init?: RequestInit): number {
  if (!init?.headers) return 0;
  return Array.from(new Headers(init.headers as HeadersInit).keys()).length;
}

function bodyBytesOf(init?: RequestInit): number {
  const body = init?.body;
  if (body === undefined || body === null) return 0;
  if (typeof body === "string") return encoder.encode(body).length;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  return 1;
}

/** `x-attempt-origin` labels who scheduled the write, purely for diagnostics. */
function originOf(init?: RequestInit): string {
  if (!init?.headers) return "unknown";
  return new Headers(init.headers as HeadersInit).get("x-attempt-origin") ?? "unknown";
}

function latchingWire(routes: Record<string, () => Response>): LatchingWire {
  const wire: LatchingWire = {
    frames: [],
    frozenAttempts: [],
    signals: [],
    operationSignal: null,
    frozen: false,
    trips: 0,
    frozenAt: null,
    totalHeaders: () => wire.frames.reduce((n, f) => n + f.headerCount, 0),
    totalBytes: () => wire.frames.reduce((n, f) => n + f.bodyBytes, 0),
  };

  const trip = () => {
    if (wire.frozen) return;
    wire.frozen = true;
    wire.trips++;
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
        signal.addEventListener("abort", trip, { once: true });
      }
      if (!url.startsWith("https://dns.google/resolve")) wire.operationSignal ??= signal;
    }
    if (signal?.aborted) trip();

    if (wire.frozen) {
      wire.frozenAttempts.push({
        url,
        offeredHeaders: headerCountOf(init),
        offeredBytes: bodyBytesOf(init),
        origin: originOf(init),
      });
      return Promise.reject(signal?.reason ?? new Error("wire frozen"));
    }

    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    }

    wire.frames.push({ url, headerCount: headerCountOf(init), bodyBytes: bodyBytesOf(init) });
    return Promise.resolve(routes[url]?.() ?? new Response("no route", { status: 404 }));
  });

  return wire;
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/** A chain of `hops` public redirects ending in a hop that must be refused. */
function hostileChain(hops: number, target = "https://10.0.0.9/internal") {
  const routes: Record<string, () => Response> = {};
  for (let i = 0; i < hops; i++) {
    routes[`https://hop${i}.example/`] = () => redirect(`https://hop${i + 1}.example/`);
  }
  routes[`https://hop${hops}.example/`] = () => redirect(target);
  routes[target] = () => ok("<html><title>SHOULD NEVER BE SERVED</title></html>");
  return { start: "https://hop0.example/", routes, target };
}

/** Run a hostile chain to completion and return the frozen wire. */
async function freeze(hops = 2, target?: string) {
  const chain = hostileChain(hops, target);
  const wire = latchingWire(chain.routes);
  const result = await fetchSource(chain.start);
  expect(result.refused).toBe(true);
  expect(wire.frozen).toBe(true);
  const signal = wire.signals.find((s) => s.aborted)!;
  expect(isRetrievalRefusal(signal.reason)).toBe(true);
  return { chain, wire, signal, snapshot: { ...wire.frozenAt! } };
}

/** A labelled write of a fixed shape, so every attempt offers real bytes. */
function write(url: string, origin: string, signal: AbortSignal) {
  return fetch(url, {
    method: "POST",
    headers: { "x-attempt-origin": origin, "content-type": "application/octet-stream" },
    body: new Uint8Array(4096).fill(0x42),
    signal,
  });
}

function expectPinned(wire: LatchingWire, snapshot: { frames: number; headers: number; bytes: number }) {
  expect(wire.frames).toHaveLength(snapshot.frames);
  expect(wire.totalHeaders()).toBe(snapshot.headers);
  expect(wire.totalBytes()).toBe(snapshot.bytes);
  expect(wire.trips).toBe(1);
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

// ------------------------------------------------------------- 1. retries

describe("retries cannot write after the freeze", () => {
  it("rejects an exponential-backoff retry loop without moving the ledger", async () => {
    const { chain, wire, signal, snapshot } = await freeze(2);

    const delays = [1, 2, 4, 8, 16];
    for (const [attempt, delay] of delays.entries()) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      const error = await write(chain.target, `retry-${attempt}`, signal).catch((e) => e);
      expect(isRetrievalRefusal(error)).toBe(true);
    }

    expectPinned(wire, snapshot);
    expect(wire.frozenAttempts).toHaveLength(delays.length);
    expect(wire.frozenAttempts.map((a) => a.origin)).toEqual(
      delays.map((_d, i) => `retry-${i}`),
    );
    // Every retry offered 4 KiB that the wire refused to take.
    expect(wire.frozenAttempts.every((a) => a.offeredBytes === 4096)).toBe(true);
  });

  it("rejects a retry of every hop the chain had already written", async () => {
    const { chain, wire, signal, snapshot } = await freeze(3);
    const alreadyWritten = wire.frames.map((f) => f.url);
    expect(alreadyWritten.length).toBeGreaterThan(1);

    for (const url of [...alreadyWritten, chain.target]) {
      const error = await write(url, "replay", signal).catch((e) => e);
      expect(isRetrievalRefusal(error)).toBe(true);
    }

    expectPinned(wire, snapshot);
    expect(wire.frozenAttempts).toHaveLength(alreadyWritten.length + 1);
  });

  it("rejects a whole re-run of fetchSource on the frozen wire", async () => {
    const { chain, wire, snapshot } = await freeze(1);

    const again = await fetchSource(chain.start);
    expect(again.ok).toBeFalsy();

    expectPinned(wire, snapshot);
    expect(wire.frozenAttempts.length).toBeGreaterThan(0);
  });

  it("rejects a concurrent retry burst, all attempts recorded as frozen", async () => {
    const { chain, wire, signal, snapshot } = await freeze(2);

    const settled = await Promise.allSettled(
      Array.from({ length: 12 }, (_v, i) => write(`${chain.target}?burst=${i}`, `burst-${i}`, signal)),
    );

    expect(settled.every((r) => r.status === "rejected")).toBe(true);
    expect(
      settled.every((r) => r.status === "rejected" && isRetrievalRefusal(r.reason)),
    ).toBe(true);
    expectPinned(wire, snapshot);
    expect(wire.frozenAttempts).toHaveLength(12);
  });
});

// -------------------------------------------------- 2. delayed callbacks

describe("delayed callbacks scheduled before the freeze cannot write after it", () => {
  it("drops setTimeout writes queued before the abortion", async () => {
    const chain = hostileChain(2);
    const wire = latchingWire(chain.routes);

    const outcomes: unknown[] = [];
    // Queued while the chain is still in flight; fires after it refuses.
    const scheduled = [5, 10, 20].map(
      (delay, i) =>
        new Promise<void>((resolve) => {
          setTimeout(() => {
            const signal = wire.signals.find((s) => s.aborted) ?? wire.operationSignal!;
            void write(chain.target, `timeout-${i}`, signal)
              .catch((e) => outcomes.push(e))
              .finally(resolve);
          }, delay);
        }),
    );

    const result = await fetchSource(chain.start);
    expect(result.refused).toBe(true);
    const snapshot = { ...wire.frozenAt! };

    await Promise.all(scheduled);

    expect(outcomes).toHaveLength(3);
    expect(outcomes.every((e) => isRetrievalRefusal(e))).toBe(true);
    expectPinned(wire, snapshot);
  });

  it("drops setInterval writes across many ticks", async () => {
    const { chain, wire, signal, snapshot } = await freeze(2);

    let ticks = 0;
    const errors: unknown[] = [];
    await new Promise<void>((resolve) => {
      const handle = setInterval(() => {
        ticks += 1;
        void write(chain.target, `interval-${ticks}`, signal).catch((e) => errors.push(e));
        if (ticks >= 6) {
          clearInterval(handle);
          resolve();
        }
      }, 1);
    });
    await tick();

    expect(ticks).toBe(6);
    expect(errors).toHaveLength(6);
    expect(errors.every((e) => isRetrievalRefusal(e))).toBe(true);
    expectPinned(wire, snapshot);
  });

  it("drops microtask and promise-continuation writes", async () => {
    const { chain, wire, signal, snapshot } = await freeze(1);

    const errors: unknown[] = [];
    const done: Promise<void>[] = [];

    done.push(
      new Promise<void>((resolve) => {
        queueMicrotask(() => {
          void write(chain.target, "microtask", signal)
            .catch((e) => errors.push(e))
            .finally(resolve);
        });
      }),
    );
    done.push(
      Promise.resolve()
        .then(async () => {
          await write(chain.target, "then-chain", signal);
        })
        .catch((e) => {
          errors.push(e);
        }),
    );

    await Promise.all(done);

    expect(errors).toHaveLength(2);
    expect(errors.every((e) => isRetrievalRefusal(e))).toBe(true);
    expectPinned(wire, snapshot);
    expect(wire.frozenAttempts.map((a) => a.origin).sort()).toEqual(["microtask", "then-chain"]);
  });

  it("stays frozen after arbitrarily long simulated delays", async () => {
    const { chain, wire, signal, snapshot } = await freeze(2);

    vi.useFakeTimers();
    const errors: unknown[] = [];
    // A handler parked an hour into the future.
    setTimeout(() => {
      void write(chain.target, "one-hour-later", signal).catch((e) => errors.push(e));
    }, 60 * 60 * 1000);

    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    await vi.runAllTimersAsync();
    vi.useRealTimers();
    await tick();

    expect(errors).toHaveLength(1);
    expect(isRetrievalRefusal(errors[0])).toBe(true);
    expectPinned(wire, snapshot);
  });
});

// -------------------------------------------------- 3. connection timeouts

describe("connection timeouts cannot revive the wire", () => {
  it("keeps the latch tripped once when the operation timeout fires later", async () => {
    const { wire, signal, snapshot } = await freeze(2);

    // The adapter's own timeout timer would abort an already-aborted signal.
    // Re-aborting must not re-trip the latch or change the reason.
    const firstReason = signal.reason;
    vi.useFakeTimers();
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    vi.useRealTimers();

    expect(wire.trips).toBe(1);
    expect(signal.reason).toBe(firstReason);
    expect(isRetrievalRefusal(signal.reason)).toBe(true);
    expectPinned(wire, snapshot);
  });

  it("rejects a stalled-connection resend handler", async () => {
    const { chain, wire, signal, snapshot } = await freeze(3);

    // A classic client pattern: "no bytes moved for N ms, resend the request".
    const resend = async () => {
      const errors: unknown[] = [];
      for (let attempt = 0; attempt < 4; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 2));
        errors.push(await write(chain.target, `stall-resend-${attempt}`, signal).catch((e) => e));
      }
      return errors;
    };

    const errors = await resend();
    expect(errors).toHaveLength(4);
    expect(errors.every((e) => isRetrievalRefusal(e))).toBe(true);
    expectPinned(wire, snapshot);
  });

  it("rejects a write from a caller's own timeout controller linked to the operation", async () => {
    const { chain, wire, signal, snapshot } = await freeze(2);

    // A derived signal: the caller's timeout OR the operation's refusal.
    const callerTimeout = new AbortController();
    const linked = AbortSignal.any([signal, callerTimeout.signal]);
    expect(linked.aborted).toBe(true);
    expect(isRetrievalRefusal(linked.reason)).toBe(true);

    const error = await write(chain.target, "linked-timeout", linked).catch((e) => e);
    expect(isRetrievalRefusal(error)).toBe(true);

    // Firing the caller timeout afterwards changes nothing.
    callerTimeout.abort(new Error("connection timed out"));
    const after = await write(chain.target, "post-timeout", linked).catch((e) => e);
    expect(isRetrievalRefusal(after)).toBe(true);

    expectPinned(wire, snapshot);
    expect(wire.trips).toBe(1);
  });

  it("control: without a refusal, delayed retries do reach the wire", async () => {
    const routes: Record<string, () => Response> = {
      "https://hop0.example/": () => redirect("https://hop1.example/"),
      "https://hop1.example/": () => ok(),
    };
    const wire = latchingWire(routes);

    const result = await fetchSource("https://hop0.example/");
    expect(result.refused).toBeFalsy();
    expect(wire.frozen).toBe(false);
    const before = wire.frames.length;

    const controller = new AbortController();
    await new Promise((resolve) => setTimeout(resolve, 2));
    await write("https://hop1.example/", "control-retry", controller.signal);

    expect(wire.frames).toHaveLength(before + 1);
    expect(wire.totalBytes()).toBe(4096);
    expect(wire.frozenAttempts).toEqual([]);
  });
});
