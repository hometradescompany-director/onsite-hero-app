// Steward Research — property-based redirect-chain tests.
//
// The example-based suites cover named scenarios. This suite generates random
// chains — random redirect statuses, random Location shapes, random DNS
// rebinding behaviour — and asserts the invariants that must hold for EVERY
// chain the adapter can encounter:
//
//   I1  A refusal never issues a request to the refused target.
//   I2  A refusal aborts the operation's signal with a RetrievalRefusedError
//       before returning, and every signal in the chain shares that reason.
//   I3  No redirect body is ever read: only the final 200 response's body is
//       consumed as evidence.
//   I4  All outbound traffic (DNS + sockets) stops at the refusal point.
//   I5  The audit trail ends with exactly one refused hop, whose reason equals
//       result.error; a successful chain has only followed hops.
import { describe, it, expect, vi, afterEach } from "vitest";
import fc from "fast-check";

import {
  fetchSource,
  isRetrievalRefusal,
  RetrievalRefusedError,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

const ORIGIN = "https://origin.example/0";

/** Redirect statuses the adapter is required to treat identically. */
const statusArb = fc.constantFrom(301, 302, 303, 307, 308);

/** The shapes a Location header can take, safe and hostile alike. */
type LocationShape =
  | { kind: "absolute" }
  | { kind: "relative" }
  | { kind: "protocol-relative" }
  | { kind: "downgrade" }
  | { kind: "private-literal"; host: string }
  | { kind: "internal-name"; host: string }
  | { kind: "non-http"; scheme: string }
  | { kind: "loop" }
  | { kind: "missing" }
  | { kind: "blank" }
  | { kind: "malformed" };

const locationArb: fc.Arbitrary<LocationShape> = fc.oneof(
  fc.constant({ kind: "absolute" } as const),
  fc.constant({ kind: "relative" } as const),
  fc.constant({ kind: "protocol-relative" } as const),
  fc.constant({ kind: "downgrade" } as const),
  fc
    .constantFrom("127.0.0.1", "10.0.0.7", "192.168.5.5", "169.254.169.254", "172.20.1.1", "[::1]")
    .map((host) => ({ kind: "private-literal", host }) as const),
  fc
    .constantFrom("svc.internal", "printer.local", "localhost")
    .map((host) => ({ kind: "internal-name", host }) as const),
  fc.constantFrom("file", "gopher", "ftp").map((scheme) => ({ kind: "non-http", scheme }) as const),
  fc.constant({ kind: "loop" } as const),
  fc.constant({ kind: "missing" } as const),
  fc.constant({ kind: "blank" } as const),
  fc.constant({ kind: "malformed" } as const),
);

interface HopSpec {
  status: number;
  location: LocationShape;
  /** When true, the hop's hostname answers DoH with a private address. */
  rebinds: boolean;
}

const hopArb: fc.Arbitrary<HopSpec> = fc.record({
  status: statusArb,
  location: locationArb,
  rebinds: fc.boolean(),
});

const chainArb = fc.array(hopArb, { minLength: 1, maxLength: MAX_REDIRECTS + 3 });

/** Absolute URL for hop index `i` of the generated chain. */
const hopUrl = (i: number) => `https://hop${i}.example/${i}`;
const hopHost = (i: number) => `hop${i}.example`;

/**
 * Resolve a hop's Location header, given the URL that hop is served from.
 * `target` is the URL the adapter would legitimately follow to, or null when
 * the shape is one the adapter must refuse.
 */
function locationFor(
  shape: LocationShape,
  index: number,
  from: string,
): { header: string | null; target: string | null } {
  const next = index + 1;
  switch (shape.kind) {
    case "absolute":
      return { header: hopUrl(next), target: hopUrl(next) };
    case "relative": {
      const resolved = new URL(`/${next}`, from).toString();
      return { header: `/${next}`, target: resolved };
    }
    case "protocol-relative":
      return { header: `//${hopHost(next)}/${next}`, target: hopUrl(next) };
    case "downgrade":
      return { header: `http://${hopHost(next)}/${next}`, target: null };
    case "private-literal":
    case "internal-name":
      return { header: `https://${shape.host}/${next}`, target: null };
    case "non-http":
      return { header: `${shape.scheme}://${hopHost(next)}/${next}`, target: null };
    case "loop":
      return { header: from, target: null };
    case "missing":
      return { header: null, target: null };
    case "blank":
      return { header: "   ", target: null };
    case "malformed":
      return { header: "https://[bad", target: null };
  }
}

interface Timeline {
  /** Ordered record of every outbound call: DNS lookups and socket fetches. */
  events: Array<{ type: "dns" | "fetch"; target: string }>;
  /** Signals handed to retrieval requests. */
  signals: AbortSignal[];
  /** URLs whose response body was actually read by the adapter. */
  bodiesRead: string[];
  /** The URLs the generated chain serves redirects from, in order. */
  chainUrls: string[];
}

/**
 * Build a Response that records any consumption of its body. Cancellation is
 * NOT consumption: the adapter is allowed (and required) to destroy bodies it
 * will not use, so only `text`/`json`/`arrayBuffer`/`blob`/`formData` calls and
 * reader acquisition count as a read.
 */
function probedResponse(
  url: string,
  init: ResponseInit,
  body: string,
  timeline: Timeline,
): Response {
  const res = new Response(body, init);
  for (const method of ["text", "json", "arrayBuffer", "blob", "formData"] as const) {
    const original = (res as unknown as Record<string, () => unknown>)[method]!.bind(res);
    Object.defineProperty(res, method, {
      configurable: true,
      value: (...args: unknown[]) => {
        timeline.bodiesRead.push(url);
        return (original as (...a: unknown[]) => unknown)(...args);
      },
    });
  }
  const stream = res.body;
  if (stream) {
    const getReader = stream.getReader.bind(stream);
    Object.defineProperty(stream, "getReader", {
      configurable: true,
      value: (...args: unknown[]) => {
        timeline.bodiesRead.push(url);
        return (getReader as (...a: unknown[]) => ReadableStreamDefaultReader)(...args);
      },
    });
  }
  return res;
}

/** Serve a generated chain, tracing DNS, sockets, signals, and body reads. */
function serveChain(chain: HopSpec[]): Timeline {
  const timeline: Timeline = { events: [], signals: [], bodiesRead: [], chainUrls: [] };

  // Walk the chain once so each hop is served from the URL the adapter will
  // actually request, whatever Location shape the generator produced.
  const routes = new Map<string, { status: number; header: string | null }>();
  const rebindingHosts = new Set<string>();
  let current = ORIGIN;
  for (let i = 0; i < chain.length; i++) {
    const hop = chain[i]!;
    const { header, target } = locationFor(hop.location, i, current);
    routes.set(current, { status: hop.status, header });
    timeline.chainUrls.push(current);
    if (hop.rebinds) rebindingHosts.add(new URL(current).hostname);
    if (!target) break;
    current = target;
  }

  vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
    const raw = String(input);
    if (raw.startsWith("https://dns.google/resolve")) {
      const name = new URL(raw).searchParams.get("name") ?? "";
      timeline.events.push({ type: "dns", target: name });
      const answers = rebindingHosts.has(name) ? ["127.0.0.1"] : ["93.184.216.34"];
      return Promise.resolve(
        new Response(JSON.stringify({ Answer: answers.map((data) => ({ type: 1, data })) }), {
          status: 200,
          headers: { "content-type": "application/dns-json" },
        }),
      );
    }

    timeline.events.push({ type: "fetch", target: raw });
    if (init?.signal) timeline.signals.push(init.signal as AbortSignal);

    const route = routes.get(raw);
    if (!route) {
      // Beyond the generated chain: an honest terminal document.
      return Promise.resolve(
        probedResponse(
          raw,
          { status: 200, headers: { "content-type": "text/html" } },
          "<html><title>End</title></html>",
          timeline,
        ),
      );
    }
    const headers: Record<string, string> = { "content-type": "text/html" };
    if (route.header !== null) headers.location = route.header;
    return Promise.resolve(
      probedResponse(raw, { status: route.status, headers }, "<html>redirect body</html>", timeline),
    );
  });

  return timeline;
}

describe("property: generated redirect chains", () => {
  it("never issues I/O past a refusal and never reads a redirect body", async () => {
    await fc.assert(
      fc.asyncProperty(chainArb, async (chain) => {
        vi.restoreAllMocks();
        const timeline = serveChain(chain);
        const result = await fetchSource(ORIGIN);

        const fetches = timeline.events.filter((e) => e.type === "fetch").map((e) => e.target);

        // I3 — a redirect body is never read. Only the terminal 200 may be,
        // and on a refusal every response fetched was a redirect.
        const redirectUrls = new Set(result.refused ? fetches : fetches.slice(0, -1));
        for (const read of timeline.bodiesRead) {
          expect(redirectUrls.has(read)).toBe(false);
        }

        if (result.refused && result.hops.length === 0) {
          // Refused at the origin itself (its name resolves private): the
          // refusal lands before a single socket is opened, so there is no
          // hop to audit and nothing could have been read.
          expect(fetches).toHaveLength(0);
          expect(timeline.signals).toHaveLength(0);
          expect(timeline.bodiesRead).toHaveLength(0);
        } else if (result.refused) {
          // I5 — exactly one refused hop, last in the trail, reason matches.
          const refused = result.hops.filter((h) => h.outcome === "refused");
          expect(refused).toHaveLength(1);
          expect(result.hops.at(-1)!.outcome).toBe("refused");
          expect(result.hops.at(-1)!.reason).toBe(result.error);
          expect(result.text).toBeNull();
          expect(result.hash).toBeNull();

          // I1 — the refused target was never requested. A loop refusal is the
          // one case where the target legitimately appears in the trail: it is
          // a URL already fetched earlier, which is exactly why it is refused.
          const refusedTarget = result.hops.at(-1)!.to;
          const isLoop = result.error === "Refused: redirect loop detected.";
          if (refusedTarget && !isLoop) expect(fetches).not.toContain(refusedTarget);
          if (refusedTarget && isLoop) {
            // It must not be requested a second time.
            expect(fetches.filter((u) => u === refusedTarget)).toHaveLength(1);
          }

          // I2 — aborted, with the refusal as the shared reason.
          expect(timeline.signals.length).toBeGreaterThan(0);
          for (const signal of timeline.signals) {
            expect(signal.aborted).toBe(true);
            expect(isRetrievalRefusal(signal.reason)).toBe(true);
          }
          const reasons = new Set(timeline.signals.map((s) => s.reason));
          expect(reasons.size).toBe(1);
          expect((timeline.signals[0]!.reason as RetrievalRefusedError).reason).toBe(result.error);

          // I4 — the last outbound event is the refusing hop's own request or
          // its admission lookup; nothing happens afterwards.
          const lastFetch = fetches.at(-1)!;
          const from = result.hops.at(-1)!.from;
          expect(lastFetch).toBe(from);
          const lastFetchAt = timeline.events.reduce(
            (acc, e, i) => (e.type === "fetch" ? i : acc),
            -1,
          );
          const tail = timeline.events.slice(lastFetchAt + 1);
          expect(tail.filter((e) => e.type === "fetch")).toHaveLength(0);
          expect(lastFetch).toBe(from);
        } else {
          // A completed chain: every hop followed, evidence from the terminal.
          expect(result.hops.every((h) => h.outcome === "followed")).toBe(true);
          expect(result.hops.length).toBeLessThanOrEqual(MAX_REDIRECTS);
          expect(result.error).toBeUndefined();
          expect(timeline.signals.every((s) => !s.aborted)).toBe(true);
          // Reading via `text()` also acquires a reader, so dedupe: the point
          // is that the terminal document is the ONLY body ever consumed.
          expect([...new Set(timeline.bodiesRead)]).toEqual([fetches.at(-1)]);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("refuses every chain containing a hostile hop before that hop is requested", async () => {
    const hostileArb = fc
      .record({
        prefix: fc.array(
          fc.record({ status: statusArb, location: fc.constantFrom(
            { kind: "absolute" } as const,
            { kind: "relative" } as const,
            { kind: "protocol-relative" } as const,
          ), rebinds: fc.constant(false) }),
          { minLength: 0, maxLength: MAX_REDIRECTS - 1 },
        ),
        hostile: fc.record({
          status: statusArb,
          location: fc.oneof(
            fc.constantFrom("127.0.0.1", "10.0.0.7", "169.254.169.254").map(
              (host) => ({ kind: "private-literal", host }) as const,
            ),
            fc.constantFrom("svc.internal", "localhost").map(
              (host) => ({ kind: "internal-name", host }) as const,
            ),
            fc.constant({ kind: "downgrade" } as const),
            fc.constant({ kind: "non-http", scheme: "file" } as const),
          ),
          rebinds: fc.constant(false),
        }),
      })
      .map(({ prefix, hostile }) => [...prefix, hostile] as HopSpec[]);

    await fc.assert(
      fc.asyncProperty(hostileArb, async (chain) => {
        vi.restoreAllMocks();
        const timeline = serveChain(chain);
        const result = await fetchSource(ORIGIN);

        expect(result.refused).toBe(true);
        expect(result.ok).toBe(false);
        const fetches = timeline.events.filter((e) => e.type === "fetch").map((e) => e.target);
        // Only the hops before and including the hostile responder were hit.
        expect(fetches).toHaveLength(chain.length);
        expect(timeline.bodiesRead).toHaveLength(0);
        expect(timeline.signals.every((s) => s.aborted)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  it("refuses a rebinding hop after exactly one admission lookup and zero connects to it", async () => {
    const rebindArb = fc
      .record({
        depth: fc.integer({ min: 1, max: MAX_REDIRECTS - 1 }),
        status: statusArb,
      })
      .map(({ depth, status }) =>
        Array.from({ length: depth + 1 }, (_, i) => ({
          status,
          location: { kind: "absolute" } as const,
          // The hop we are about to admit answers DNS with a private address.
          rebinds: i === depth,
        })),
      );

    await fc.assert(
      fc.asyncProperty(rebindArb, async (chain) => {
        vi.restoreAllMocks();
        const timeline = serveChain(chain);
        const result = await fetchSource(ORIGIN);

        expect(result.refused).toBe(true);
        expect(result.error).toContain("resolves to a private address");

        const rebindUrl = timeline.chainUrls.at(-1)!;
        const rebindHost = new URL(rebindUrl).hostname;
        const lookups = timeline.events.filter((e) => e.type === "dns" && e.target === rebindHost);
        const connects = timeline.events.filter((e) => e.type === "fetch" && e.target === rebindUrl);

        // Resolved once at admission (one A and one AAAA query), never connected to.
        expect(lookups).toHaveLength(2);
        expect(connects).toHaveLength(0);
        expect(timeline.bodiesRead).toHaveLength(0);
      }),
      { numRuns: 150 },
    );
  });
});
