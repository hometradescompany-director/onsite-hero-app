// Steward Research — property-based fuzzing of the permanent wire freeze.
//
// The example-based freeze suite picks fixed depths and fixed hostile hops.
// This suite fuzzes the whole shape: how long the chain is, where in the chain
// the refuse point sits, which kind of refusal trips it, which redirect status
// each hop uses, and what kind of activity is attempted after the freeze
// (retries, concurrent bursts, delayed writes, brand-new retrievals, growing
// header sets and body buffers).
//
// The invariant under fuzz, for every generated case:
//
//   F1  The latch trips exactly once, with a RetrievalRefusedError as reason.
//   F2  The frames written before the freeze are exactly the admitted hops —
//       the refuse point itself never produces a frame.
//   F3  After the freeze, the frame / header / byte counters are pinned to
//       their snapshot value forever, through arbitrary post-freeze activity.
//   F4  Every post-freeze attempt is recorded as frozen and rejects with the
//       refusal reason, no matter how much it offered to write.
//   F5  A fully public chain never trips the latch at all.
import { describe, it, expect, vi, afterEach } from "vitest";
import fc from "fast-check";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

// ----------------------------------------------------------- the latching wire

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
  /** How many times the latch tripped; must never exceed one. */
  trips: number;
  frozenAt: { frames: number; headers: number; bytes: number } | null;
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

/** A one-way transport latch: abortion shuts it, nothing reopens it. */
function latchingWire(
  routes: Record<string, () => Response>,
  rebinding: Set<string>,
): LatchingWire {
  const wire: LatchingWire = {
    frames: [],
    frozenAttempts: [],
    signals: [],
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
      const answer = rebinding.has(name) ? { Answer: [{ type: 1, data: "10.0.0.9" }] } : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    wire.frames.push({ url, headerCount: headerCountOf(init), bodyBytes: bodyBytesOf(init) });
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });

  return wire;
}

// ----------------------------------------------------------------- generators

const statusArb = fc.constantFrom(301, 302, 303, 307, 308);

/** What makes the refuse point refuse. */
type RefuseKind =
  | { kind: "private-literal"; host: string }
  | { kind: "internal-name"; host: string }
  | { kind: "downgrade" }
  | { kind: "non-http"; scheme: string }
  | { kind: "rebind" }
  | { kind: "loop" }
  | { kind: "budget" };

const refuseArb: fc.Arbitrary<RefuseKind> = fc.oneof(
  fc
    .constantFrom("127.0.0.1", "10.0.0.7", "192.168.5.5", "169.254.169.254", "172.20.1.1")
    .map((host) => ({ kind: "private-literal", host }) as const),
  fc
    .constantFrom("vault.internal", "printer.local", "localhost")
    .map((host) => ({ kind: "internal-name", host }) as const),
  fc.constant({ kind: "downgrade" } as const),
  fc.constantFrom("file", "gopher", "ftp").map((scheme) => ({ kind: "non-http", scheme }) as const),
  fc.constant({ kind: "rebind" } as const),
  fc.constant({ kind: "loop" } as const),
  fc.constant({ kind: "budget" } as const),
);

/** What the caller does to the wire after it has frozen. */
interface PostFreezeSpec {
  retries: number;
  concurrent: number;
  headerCount: number;
  bodyBytes: number;
  delayTicks: number;
  /** Attempt a completely new retrieval on the frozen wire. */
  newRetrieval: boolean;
}

const postFreezeArb: fc.Arbitrary<PostFreezeSpec> = fc.record({
  retries: fc.integer({ min: 0, max: 5 }),
  concurrent: fc.integer({ min: 0, max: 5 }),
  headerCount: fc.integer({ min: 0, max: 16 }),
  bodyBytes: fc.integer({ min: 0, max: 32 * 1024 }),
  delayTicks: fc.integer({ min: 0, max: 3 }),
  newRetrieval: fc.boolean(),
});

// --------------------------------------------------------------- chain shapes

const hopUrl = (i: number) => `https://hop${i}.example/${i}`;

const redirect = (location: string, status: number) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

interface BuiltChain {
  start: string;
  routes: Record<string, () => Response>;
  /** Hops the adapter is expected to write frames for, in order. */
  admitted: string[];
  /** The hop that must never produce a frame. */
  refuseTarget: string;
  rebinding: Set<string>;
}

/** `refuseAt` is how many hops are written before the refuse point. */
function buildChain(refuseAt: number, refusal: RefuseKind, status: number): BuiltChain {
  const routes: Record<string, () => Response> = {};
  const admitted: string[] = [];
  const rebinding = new Set<string>();

  if (refusal.kind === "budget") {
    const total = MAX_REDIRECTS + 3;
    for (let i = 0; i <= total; i++) {
      const next = hopUrl(i + 1);
      routes[hopUrl(i)] = () => redirect(next, status);
    }
    for (let i = 0; i <= MAX_REDIRECTS; i++) admitted.push(hopUrl(i));
    return {
      start: hopUrl(0),
      routes,
      admitted,
      refuseTarget: hopUrl(MAX_REDIRECTS + 1),
      rebinding,
    };
  }

  for (let i = 0; i < refuseAt; i++) {
    const next = hopUrl(i + 1);
    routes[hopUrl(i)] = () => redirect(next, status);
    admitted.push(hopUrl(i));
  }
  const lastSafe = hopUrl(refuseAt);
  admitted.push(lastSafe);

  let target: string;
  switch (refusal.kind) {
    case "private-literal":
    case "internal-name":
      target = `https://${refusal.host}/secret`;
      break;
    case "downgrade":
      target = `http://plain${refuseAt}.example/downgraded`;
      break;
    case "non-http":
      target = `${refusal.scheme}://elsewhere${refuseAt}.example/resource`;
      break;
    case "rebind":
      target = `https://rebind${refuseAt}.example/data`;
      rebinding.add(`rebind${refuseAt}.example`);
      break;
    case "loop":
      target = lastSafe;
      break;
  }

  routes[lastSafe] = () => redirect(target, status);
  // Serve the refuse target too, so "never written" is a claim about the
  // adapter and not an artefact of a missing route. A loop target is an
  // already-routed hop and must keep its existing redirect.
  if (!(target in routes)) {
    routes[target] = () =>
      new Response("<html><title>SHOULD NEVER BE SERVED</title></html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
  }

  return { start: hopUrl(0), routes, admitted, refuseTarget: target, rebinding };
}

/** Build a post-freeze write of the generated size. */
function preparedWrite(spec: PostFreezeSpec, url: string) {
  const headers = new Headers();
  for (let i = 0; i < spec.headerCount; i++) headers.set(`x-post-freeze-${i}`, `v${i}`);
  return { headers, body: new Uint8Array(spec.bodyBytes).fill(0x41) };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

// -------------------------------------------------------------------- the run

describe("fuzz: the wire stays permanently frozen after mid-redirect abortion", () => {
  it("holds for every generated chain, refuse point and post-freeze activity", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 4 }),
        refuseArb,
        statusArb,
        postFreezeArb,
        async (refuseAt, refusal, status, post) => {
          vi.restoreAllMocks();
          const chain = buildChain(refuseAt, refusal, status);
          const wire = latchingWire(chain.routes, chain.rebinding);

          const result = await fetchSource(chain.start);
          expect(result.refused).toBe(true);

          // F1 — the latch tripped exactly once, with a structured refusal.
          expect(wire.frozen).toBe(true);
          expect(wire.trips).toBe(1);
          const signal = wire.signals.find((s) => s.aborted)!;
          expect(isRetrievalRefusal(signal.reason)).toBe(true);

          // F2 — the frames are exactly the admitted hops; the refuse point
          // never produced one (except a loop, whose target was an earlier hop
          // already legitimately written).
          expect(wire.frames.map((f) => f.url)).toEqual(chain.admitted);
          if (!chain.admitted.includes(chain.refuseTarget)) {
            expect(wire.frames.some((f) => f.url === chain.refuseTarget)).toBe(false);
          }
          const snapshot = { ...wire.frozenAt! };

          // ---- post-freeze activity, in whatever shape was generated ----
          for (let i = 0; i < post.delayTicks; i++) await tick();

          const attempts: string[] = [];
          for (let i = 0; i < post.retries; i++) {
            const url = `${chain.refuseTarget}?retry=${i}`;
            const { headers, body } = preparedWrite(post, url);
            attempts.push(url);
            await expect(
              fetch(url, { method: "POST", headers, body, signal }),
            ).rejects.toBe(signal.reason);
          }

          if (post.concurrent > 0) {
            const urls = Array.from(
              { length: post.concurrent },
              (_v, i) => `${chain.refuseTarget}?burst=${i}`,
            );
            attempts.push(...urls);
            const settled = await Promise.allSettled(
              urls.map((url) => {
                const { headers, body } = preparedWrite(post, url);
                return fetch(url, { method: "PUT", headers, body, signal });
              }),
            );
            expect(settled.every((r) => r.status === "rejected")).toBe(true);
          }

          if (post.newRetrieval) {
            // A brand-new retrieval on the same frozen wire writes nothing.
            const fresh = await fetchSource("https://fresh.example/report");
            expect(fresh.ok).toBeFalsy();
          }

          for (let i = 0; i < post.delayTicks; i++) await tick();

          // F3 — counters pinned to the freeze snapshot, forever.
          expect(wire.frames).toHaveLength(snapshot.frames);
          expect(wire.totalHeaders()).toBe(snapshot.headers);
          expect(wire.totalBytes()).toBe(snapshot.bytes);
          expect(wire.trips).toBe(1);

          // F4 — every attempt was recorded as frozen, and offered bytes that
          // the wire refused to take.
          for (const url of attempts) {
            expect(wire.frozenAttempts.some((a) => a.url === url)).toBe(true);
          }
          for (const attempt of wire.frozenAttempts) {
            expect(attempt.offeredBytes).toBeGreaterThanOrEqual(0);
            expect(wire.frames.some((f) => f.url === attempt.url)).toBe(
              chain.admitted.includes(attempt.url),
            );
          }
        },
      ),
      { numRuns: 150 },
    );
  });

  it("stays frozen no matter how large the post-freeze write grows", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 2 * 1024 * 1024 }),
        fc.integer({ min: 0, max: 64 }),
        async (bodyBytes, headerCount) => {
          vi.restoreAllMocks();
          const chain = buildChain(2, { kind: "internal-name", host: "vault.internal" }, 302);
          const wire = latchingWire(chain.routes, chain.rebinding);

          await fetchSource(chain.start);
          expect(wire.frozen).toBe(true);
          const snapshot = { ...wire.frozenAt! };
          const signal = wire.signals.find((s) => s.aborted)!;

          const { headers, body } = preparedWrite(
            {
              retries: 0,
              concurrent: 0,
              headerCount,
              bodyBytes,
              delayTicks: 0,
              newRetrieval: false,
            },
            chain.refuseTarget,
          );
          expect(body.byteLength).toBe(bodyBytes);

          await expect(
            fetch(chain.refuseTarget, { method: "POST", headers, body, signal }),
          ).rejects.toBe(signal.reason);

          expect(wire.totalBytes()).toBe(snapshot.bytes);
          expect(wire.totalHeaders()).toBe(snapshot.headers);
          expect(wire.frozenAttempts).toHaveLength(1);
          expect(wire.frozenAttempts[0]!.offeredBytes).toBe(bodyBytes);
        },
      ),
      { numRuns: 50 },
    );
  });

  it("never trips the latch for a fully public chain of any length", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: MAX_REDIRECTS - 1 }),
        statusArb,
        async (hops, status) => {
          vi.restoreAllMocks();
          const routes: Record<string, () => Response> = {};
          const admitted: string[] = [];
          for (let i = 0; i < hops; i++) {
            const next = hopUrl(i + 1);
            routes[hopUrl(i)] = () => redirect(next, status);
            admitted.push(hopUrl(i));
          }
          routes[hopUrl(hops)] = () =>
            new Response("<html><title>Report</title></html>", {
              status: 200,
              headers: { "content-type": "text/html" },
            });
          admitted.push(hopUrl(hops));

          const wire = latchingWire(routes, new Set());
          const result = await fetchSource(hopUrl(0));

          expect(result.refused).toBeFalsy();
          expect(wire.frozen).toBe(false);
          expect(wire.trips).toBe(0);
          expect(wire.frozenAttempts).toEqual([]);
          expect(wire.frames.map((f) => f.url)).toEqual(admitted);
          expect(wire.totalBytes()).toBe(0);
        },
      ),
      { numRuns: 40 },
    );
  });
});
