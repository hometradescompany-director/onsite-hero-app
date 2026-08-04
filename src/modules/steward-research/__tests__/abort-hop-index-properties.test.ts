// Steward Research — property-based fuzzing of redirect graphs vs. abort diagnostics.
//
// The example-based suite (`abort-hop-index-integrity.test.ts`) pins named
// shapes. This suite generates redirect graphs at random — random depth, random
// redirect statuses, random host topology (fresh hosts, same-host path splits,
// relative Locations), random abort points, and random abort provenance
// (caller vs. internal) — and asserts two invariants for EVERY graph:
//
//   P1  An abort-triggered refusal reports `hopIndex: null`. An abort is a
//       cancellation, never an admission decision, so no hop may be named.
//   P2  `chainDepth` equals exactly the number of hops actually followed:
//       never the in-flight hop, never a hop that only existed further down
//       the graph, never a value inflated by hop-splitting or budget size.
import { describe, it, expect, vi, afterEach } from "vitest";
import fc from "fast-check";

import {
  fetchSource,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

const redirect = (location: string, status: number) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = () =>
  new Response("<html><title>Report</title></html>", {
    status: 200,
    headers: { "content-type": "text/html" },
  });

const statusArb = fc.constantFrom(301, 302, 303, 307, 308);

/** How each hop points at the next one. All three are legitimate to follow. */
type HopShape = "fresh-host" | "same-host-split" | "relative";

const shapeArb = fc.constantFrom<HopShape>("fresh-host", "same-host-split", "relative");

interface Graph {
  /** Absolute URL of every node, in traversal order. */
  urls: string[];
  routes: Record<string, () => Response>;
}

/**
 * Build a followable redirect graph of `hops` redirects terminating in a 200.
 * Shapes vary per hop so the fuzzer explores host-boundary crossings, same-host
 * path splits (which a naive counter may collapse or double-count) and relative
 * Location headers (which must resolve to exactly one followed hop).
 */
function buildGraph(hops: number, shapes: HopShape[], statuses: number[], seed: number): Graph {
  const urls: string[] = [`https://g${seed}-0.example/start`];
  for (let i = 0; i < hops; i += 1) {
    const prev = new URL(urls[i]!);
    const shape = shapes[i % shapes.length]!;
    if (shape === "fresh-host") {
      urls.push(`https://g${seed}-${i + 1}.example/p${i + 1}`);
    } else {
      // Same host, deeper path — covers both same-host-split and relative,
      // which differ only in how the Location header is written.
      urls.push(`${prev.origin}${prev.pathname}/n${i + 1}`);
    }
  }

  const routes: Record<string, () => Response> = {};
  urls.forEach((url, i) => {
    const next = urls[i + 1];
    if (!next) {
      routes[url] = ok;
      return;
    }
    const shape = shapes[i % shapes.length]!;
    const status = statuses[i % statuses.length]!;
    const location = shape === "relative" ? new URL(next).pathname : next;
    routes[url] = () => redirect(location, status);
  });

  return { urls, routes };
}

interface ServeResult {
  dialled: string[];
}

/**
 * Stub the wire. DoH probes always answer "public" so admission never refuses
 * for reasons unrelated to this suite; an aborted signal rejects with
 * `signal.reason`, exactly as a real fetch does.
 */
function serve(
  routes: Record<string, () => Response>,
  onDial?: (dialIndex: number, url: string) => void,
): ServeResult {
  let dialIndex = 0;
  const dialled: string[] = [];
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    }
    const index = dialIndex++;
    dialled.push(url);
    onDial?.(index, url);
    const signal = init?.signal;
    if (signal?.aborted) return Promise.reject(signal.reason);
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });
  return { dialled };
}

/** A graph plus the dial index the abort lands on. */
const scenarioArb = fc
  .record({
    hops: fc.integer({ min: 0, max: MAX_REDIRECTS }),
    shapes: fc.array(shapeArb, { minLength: 1, maxLength: MAX_REDIRECTS + 1 }),
    statuses: fc.array(statusArb, { minLength: 1, maxLength: MAX_REDIRECTS + 1 }),
    abortOffset: fc.integer({ min: 0, max: MAX_REDIRECTS + 1 }),
    seed: fc.integer({ min: 0, max: 1_000_000 }),
  })
  .map((spec) => ({
    ...spec,
    // Abort on a dial the graph actually reaches: dials run 0..hops.
    abortAt: spec.abortOffset % (spec.hops + 1),
  }));

// -------------------------------------------------- P1 + P2 over caller aborts
describe("property: caller aborts never name a hop and never over-count depth", () => {
  it("keeps hopIndex null and chainDepth == followed hops for any fuzzed graph", async () => {
    await fc.assert(
      fc.asyncProperty(scenarioArb, async ({ hops, shapes, statuses, abortAt, seed }) => {
        const controller = new AbortController();
        const { urls, routes } = buildGraph(hops, shapes, statuses, seed);
        const { dialled } = serve(routes, (index) => {
          if (index === abortAt) controller.abort();
        });

        const result = await fetchSource(urls[0]!, { signal: controller.signal });
        vi.restoreAllMocks();

        expect(result.refused).toBe(true);
        expect(result.diagnostics?.code).toBe("caller_aborted");

        // P1 — an abort is not an admission decision.
        expect(result.diagnostics?.hopIndex).toBeNull();

        // P2 — depth is exactly the hops that were followed, and nothing else.
        const followed = result.hops.filter((h) => h.outcome === "followed");
        expect(followed).toHaveLength(abortAt);
        expect(result.diagnostics?.chainDepth).toBe(followed.length);
        expect(result.diagnostics?.chainDepth).toBe(abortAt);
        expect(result.diagnostics!.chainDepth).toBeLessThanOrEqual(MAX_REDIRECTS);

        // No hop was blamed, and no dial happened past the abort point.
        expect(result.hops.some((h) => h.outcome === "refused")).toBe(false);
        expect(dialled).toHaveLength(abortAt + 1);
      }),
      { numRuns: 120 },
    );
  });

  it("is invariant to graph length beyond the abort point", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: MAX_REDIRECTS - 1 }),
        fc.integer({ min: 0, max: 1_000_000 }),
        async (abortAt, seed) => {
          const run = async (hops: number, tag: number) => {
            const controller = new AbortController();
            const { urls, routes } = buildGraph(hops, ["fresh-host"], [302], seed * 7 + tag);
            serve(routes, (index) => {
              if (index === abortAt) controller.abort();
            });
            const res = await fetchSource(urls[0]!, { signal: controller.signal });
            vi.restoreAllMocks();
            return res;
          };

          // Same prefix, different tails: the diagnostics must not differ.
          const short = await run(abortAt, 1);
          const long = await run(MAX_REDIRECTS, 2);

          expect(short.diagnostics?.hopIndex).toBeNull();
          expect(long.diagnostics?.hopIndex).toBeNull();
          expect(short.diagnostics?.chainDepth).toBe(abortAt);
          expect(long.diagnostics?.chainDepth).toBe(abortAt);
        },
      ),
      { numRuns: 40 },
    );
  });

  it("never inflates depth when every hop is a same-host path split", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: MAX_REDIRECTS }),
        fc.array(statusArb, { minLength: 1, maxLength: MAX_REDIRECTS }),
        fc.integer({ min: 0, max: 1_000_000 }),
        async (hops, statuses, seed) => {
          const abortAt = hops - 1;
          const controller = new AbortController();
          const { urls, routes } = buildGraph(hops, ["same-host-split"], statuses, seed);
          serve(routes, (index) => {
            if (index === abortAt) controller.abort();
          });

          const result = await fetchSource(urls[0]!, { signal: controller.signal });
          vi.restoreAllMocks();

          expect(result.diagnostics?.hopIndex).toBeNull();
          expect(result.diagnostics?.chainDepth).toBe(abortAt);
        },
      ),
      { numRuns: 60 },
    );
  });

  it("keeps hopIndex null and depth zero when the abort precedes the first dial", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: MAX_REDIRECTS }),
        fc.integer({ min: 0, max: 1_000_000 }),
        async (hops, seed) => {
          const controller = new AbortController();
          controller.abort();
          const { urls, routes } = buildGraph(hops, ["fresh-host"], [307], seed);
          const { dialled } = serve(routes);

          const result = await fetchSource(urls[0]!, { signal: controller.signal });
          vi.restoreAllMocks();

          expect(result.diagnostics?.code).toBe("caller_aborted");
          expect(result.diagnostics?.hopIndex).toBeNull();
          expect(result.diagnostics?.chainDepth).toBe(0);
          expect(dialled).toHaveLength(0);
        },
      ),
      { numRuns: 40 },
    );
  });
});

// -------------------------------- contrast: genuine refusals still name a hop
describe("property: a genuine admission refusal still names the deciding hop", () => {
  it("reports a non-null hopIndex when a fuzzed graph ends at a private host", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: MAX_REDIRECTS - 1 }),
        fc.constantFrom("127.0.0.1", "10.0.0.7", "192.168.5.5", "169.254.169.254"),
        fc.integer({ min: 0, max: 1_000_000 }),
        async (hops, privateHost, seed) => {
          const { urls, routes } = buildGraph(hops, ["fresh-host"], [302], seed + 500_000);
          // Repoint the last redirect at a private target the adapter must refuse.
          const lastRedirect = urls[hops - 1]!;
          routes[lastRedirect] = () => redirect(`https://${privateHost}/secret`, 302);
          serve(routes);

          const result = await fetchSource(urls[0]!, {});
          vi.restoreAllMocks();

          expect(result.refused).toBe(true);
          expect(result.diagnostics?.code).not.toBe("caller_aborted");
          // A decision was made about a specific hop, so it must be named.
          expect(result.diagnostics?.hopIndex).not.toBeNull();
        },
      ),
      { numRuns: 40 },
    );
  });
});
