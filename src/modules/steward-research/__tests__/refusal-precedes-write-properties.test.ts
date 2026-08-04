// Steward Research — property-based "refusal precedes the write" tests.
//
// The example-based ordering suites pick named hostile targets and one fixed
// allocation shape. This suite randomises both halves of the claim:
//
//   * the chain: how many safe hops precede the refusal, which redirect status
//     each uses, which Location shape finally triggers the refusal, and whether
//     the refusal is decided by URL admission, by DNS, by the redirect budget,
//     or by a loop;
//   * the allocation: how many headers were built, how large the body buffer
//     was, whether it was a string / ArrayBuffer / typed array / stream, and
//     whether the allocation happened before or after the refusal was decided.
//
// Across every generated combination the same invariants must hold:
//
//   P1  The transport is entered exactly once per admitted hop, and never for
//       the refused target.
//   P2  The abort marker precedes every blocked write and follows every
//       admitted entry — one monotonic timeline, no interleaving.
//   P3  No headers and no body bytes are ever committed for a refused target,
//       regardless of how much was allocated beforehand.
//   P4  The operation signal aborts with a RetrievalRefusedError, and every
//       blocked write rejects with that exact reason.
//   P5  Allocation size and shape have zero influence on any of the above.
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

// ----------------------------------------------------------------- generators

/** Redirect statuses the adapter must treat identically. */
const statusArb = fc.constantFrom(301, 302, 303, 307, 308);

/** The ways a chain can end in a refusal. */
type RefusalKind =
  | { kind: "private-literal"; host: string }
  | { kind: "internal-name"; host: string }
  | { kind: "downgrade" }
  | { kind: "non-http"; scheme: string }
  | { kind: "rebind" }
  | { kind: "loop" }
  | { kind: "budget" };

const refusalArb: fc.Arbitrary<RefusalKind> = fc.oneof(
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

/** How a prepared-but-refused write was allocated. */
interface AllocationSpec {
  headerCount: number;
  bodyBytes: number;
  bodyShape: "none" | "string" | "arraybuffer" | "typedarray" | "stream";
  /** True when allocation happened before the refusal was decided. */
  allocateFirst: boolean;
  method: string;
  /** How many prepared writes are attempted against the aborted signal. */
  attempts: number;
}

const allocationArb: fc.Arbitrary<AllocationSpec> = fc.record({
  headerCount: fc.integer({ min: 0, max: 24 }),
  bodyBytes: fc.integer({ min: 0, max: 64 * 1024 }),
  bodyShape: fc.constantFrom("none", "string", "arraybuffer", "typedarray", "stream"),
  allocateFirst: fc.boolean(),
  method: fc.constantFrom("GET", "POST", "PUT", "PATCH", "DELETE"),
  attempts: fc.integer({ min: 1, max: 4 }),
});

const safeHopsArb = fc.integer({ min: 0, max: 3 });

// -------------------------------------------------------------- chain builder

const hopUrl = (i: number) => `https://hop${i}.example/${i}`;

const redirect = (location: string, status: number) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

interface BuiltChain {
  start: string;
  routes: Record<string, () => Response>;
  /** URLs the adapter is expected to legitimately enter, in order. */
  admitted: string[];
  /** The URL the adapter must refuse and never enter, when knowable. */
  refusedTarget: string | null;
  /** Hostnames that answer DoH with a private address. */
  rebinding: Set<string>;
}

function buildChain(safeHops: number, refusal: RefusalKind, status: number): BuiltChain {
  const routes: Record<string, () => Response> = {};
  const admitted: string[] = [];
  const rebinding = new Set<string>();

  if (refusal.kind === "budget") {
    // A chain longer than the budget: every hop is well-formed and public, so
    // the refusal comes purely from exhausting the redirect allowance.
    const total = MAX_REDIRECTS + 2 + safeHops;
    for (let i = 0; i <= total; i++) {
      const next = hopUrl(i + 1);
      routes[hopUrl(i)] = () => redirect(next, status);
    }
    for (let i = 0; i <= MAX_REDIRECTS; i++) admitted.push(hopUrl(i));
    return {
      start: hopUrl(0),
      routes,
      admitted,
      refusedTarget: hopUrl(MAX_REDIRECTS + 1),
      rebinding,
    };
  }

  // `safeHops` public redirects, then the hop whose Location is hostile.
  for (let i = 0; i < safeHops; i++) {
    const next = hopUrl(i + 1);
    routes[hopUrl(i)] = () => redirect(next, status);
    admitted.push(hopUrl(i));
  }
  const lastSafe = hopUrl(safeHops);
  admitted.push(lastSafe);

  let target: string;
  switch (refusal.kind) {
    case "private-literal":
    case "internal-name":
      target = `https://${refusal.host}/secret`;
      break;
    case "downgrade":
      target = `http://plain${safeHops}.example/downgraded`;
      break;
    case "non-http":
      target = `${refusal.scheme}://elsewhere${safeHops}.example/resource`;
      break;
    case "rebind":
      target = `https://rebind${safeHops}.example/data`;
      rebinding.add(`rebind${safeHops}.example`);
      break;
    case "loop":
      target = lastSafe;
      break;
  }

  routes[lastSafe] = () => redirect(target, status);
  // The refused target is served too — so that "never entered" is a real claim
  // about the adapter rather than an artefact of a missing route. A loop's
  // target IS an already-served hop, so it must keep its redirect route.
  if (!(target in routes)) {
    routes[target] = () =>
      new Response("<html><title>SHOULD NEVER BE SERVED</title></html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
  }

  return { start: hopUrl(0), routes, admitted, refusedTarget: target, rebinding };
}

// ------------------------------------------------------------- the instrument

interface Timeline {
  events: string[];
  entered: string[];
  blocked: string[];
  headerCommits: string[];
  bodyCommits: string[];
  signals: AbortSignal[];
  abortAt: () => number;
}

function headerCount(init?: RequestInit): number {
  const h = init?.headers;
  if (!h) return 0;
  return Array.from(new Headers(h as HeadersInit).keys()).length;
}

function bodyByteCount(init?: RequestInit): number {
  const body = init?.body;
  if (body === undefined || body === null) return 0;
  if (typeof body === "string") return new TextEncoder().encode(body).length;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  return 1;
}

/**
 * A transport that logs the ordering of everything it does and — like a real
 * socket layer — performs no work at all once the operation is cancelled.
 */
function serveTimeline(chain: BuiltChain): Timeline {
  const events: string[] = [];
  const entered: string[] = [];
  const blocked: string[] = [];
  const headerCommits: string[] = [];
  const bodyCommits: string[] = [];
  const signals: AbortSignal[] = [];
  const watched = new Set<AbortSignal>();

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) {
      signals.push(signal);
      if (!watched.has(signal)) {
        watched.add(signal);
        signal.addEventListener("abort", () => events.push("abort"), { once: true });
      }
    }

    if (signal?.aborted) {
      blocked.push(url);
      events.push(`blocked:${url}`);
      return Promise.reject(signal.reason ?? new Error("aborted"));
    }

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      events.push(`resolve:${name}`);
      const addresses = chain.rebinding.has(name) ? ["10.0.0.9"] : [];
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    events.push(`enter:${url}`);
    entered.push(url);
    if (headerCount(init) > 0) {
      events.push(`headers:${url}`);
      headerCommits.push(url);
    }
    if (bodyByteCount(init) > 0) {
      events.push(`body:${url}`);
      bodyCommits.push(url);
    }

    const route = chain.routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });

  return {
    events,
    entered,
    blocked,
    headerCommits,
    bodyCommits,
    signals,
    abortAt: () => events.indexOf("abort"),
  };
}

/** Build a request exactly as described by the generated allocation spec. */
function allocate(spec: AllocationSpec, url: string) {
  const headers = new Headers();
  for (let i = 0; i < spec.headerCount; i++) {
    headers.set(`x-prepared-${i}`, `value-${i}-${url}`);
  }
  let body: BodyInit | undefined;
  switch (spec.bodyShape) {
    case "none":
      body = undefined;
      break;
    case "string":
      body = "A".repeat(spec.bodyBytes);
      break;
    case "arraybuffer":
      body = new ArrayBuffer(spec.bodyBytes);
      break;
    case "typedarray":
      body = new Uint8Array(spec.bodyBytes).fill(0x41);
      break;
    case "stream":
      body = new ReadableStream<Uint8Array>({
        pull(controller) {
          controller.enqueue(new Uint8Array(Math.min(spec.bodyBytes, 1024)).fill(0x41));
          controller.close();
        },
      });
      break;
  }
  return { headers, body };
}

// -------------------------------------------------------------------- the run

describe("property: refusal always precedes any transport write", () => {
  it("holds for every generated chain and allocation pattern", async () => {
    await fc.assert(
      fc.asyncProperty(
        safeHopsArb,
        refusalArb,
        statusArb,
        allocationArb,
        async (safeHops, refusal, status, allocation) => {
          vi.restoreAllMocks();
          const chain = buildChain(safeHops, refusal, status);
          const t = serveTimeline(chain);

          // Allocation may legitimately happen before the operation runs: the
          // "prepared, then invalidated" ordering must be just as safe.
          const preAllocated = allocation.allocateFirst
            ? allocate(allocation, chain.refusedTarget ?? "")
            : null;

          const result = await fetchSource(chain.start);

          // The chain is constructed to always refuse.
          expect(result.refused).toBe(true);

          // P4 — the operation aborted with a structured refusal.
          const signal = t.signals.find((s) => s.aborted);
          expect(signal).toBeDefined();
          expect(isRetrievalRefusal(signal!.reason)).toBe(true);

          // P1 — exactly the admitted hops were entered, in order, once each.
          expect(t.entered).toEqual(chain.admitted);
          if (chain.refusedTarget && !chain.admitted.includes(chain.refusedTarget)) {
            expect(t.entered).not.toContain(chain.refusedTarget);
          }

          // P2 — one monotonic timeline: every entry before the abort, every
          // blocked write after it, and the abort itself present exactly once.
          const abortAt = t.abortAt();
          expect(abortAt).toBeGreaterThanOrEqual(0);
          expect(t.events.filter((e) => e === "abort")).toHaveLength(1);
          for (const [i, e] of t.events.entries()) {
            if (e.startsWith("enter:")) expect(i).toBeLessThan(abortAt);
            if (e.startsWith("blocked:")) expect(i).toBeGreaterThan(abortAt);
          }

          // Now attempt the prepared writes against the already-refused signal.
          const attempted: string[] = [];
          for (let i = 0; i < allocation.attempts; i++) {
            const url = `${chain.refusedTarget ?? hopUrl(99)}?attempt=${i}`;
            const { headers, body } =
              preAllocated && i === 0 ? preAllocated : allocate(allocation, url);
            attempted.push(url);
            await expect(
              fetch(url, {
                method: allocation.method,
                headers,
                body: allocation.method === "GET" ? undefined : body,
                signal: signal!,
                // Streams as request bodies require duplex in some runtimes.
                ...(allocation.bodyShape === "stream" ? { duplex: "half" } : {}),
              } as RequestInit),
            ).rejects.toBe(signal!.reason);
          }

          // P3/P5 — nothing prepared ever became a commit, at any size or shape.
          expect(t.blocked).toEqual(attempted);
          for (const url of attempted) {
            expect(t.entered).not.toContain(url);
            expect(t.headerCommits).not.toContain(url);
            expect(t.bodyCommits).not.toContain(url);
          }
          // The only body commits possible are for admitted hops — and the
          // adapter issues bare GETs, so there are none at all.
          expect(t.bodyCommits).toEqual([]);
        },
      ),
      { numRuns: 150 },
    );
  });

  it("never writes for a refused hop no matter how large the allocation grows", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 4 * 1024 * 1024 }),
        fc.integer({ min: 0, max: 64 }),
        async (bodyBytes, headerCount) => {
          vi.restoreAllMocks();
          const chain = buildChain(1, { kind: "internal-name", host: "vault.internal" }, 302);
          const t = serveTimeline(chain);

          const result = await fetchSource(chain.start);
          expect(result.refused).toBe(true);

          const signal = t.signals.find((s) => s.aborted)!;
          const { headers, body } = allocate(
            {
              headerCount,
              bodyBytes,
              bodyShape: "typedarray",
              allocateFirst: false,
              method: "POST",
              attempts: 1,
            },
            chain.refusedTarget!,
          );
          // The allocation is real: the bytes exist in memory.
          expect((body as Uint8Array).byteLength).toBe(bodyBytes);

          await expect(
            fetch(chain.refusedTarget!, { method: "POST", headers, body, signal }),
          ).rejects.toBe(signal.reason);

          // Headers are committed only for admitted hops, never for the
          // refused target or the prepared write aimed at it.
          expect(t.headerCommits.every((u) => chain.admitted.includes(u))).toBe(true);
          expect(t.headerCommits).not.toContain(chain.refusedTarget);
          expect(t.bodyCommits).toEqual([]);
          expect(t.entered).not.toContain(chain.refusedTarget);
        },
      ),
      { numRuns: 60 },
    );
  });

  it("admits every hop of a fully public chain and never aborts", async () => {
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

          const t = serveTimeline({
            start: hopUrl(0),
            routes,
            admitted,
            refusedTarget: null,
            rebinding: new Set(),
          });

          const result = await fetchSource(hopUrl(0));

          expect(result.refused).toBeFalsy();
          expect(t.entered).toEqual(admitted);
          expect(t.abortAt()).toBe(-1);
          expect(t.blocked).toEqual([]);
          expect(t.bodyCommits).toEqual([]);
        },
      ),
      { numRuns: 40 },
    );
  });
});
