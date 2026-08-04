// Steward Research — the refusal survives every boundary it crosses.
//
// A refusal is decided deep inside the adapter, then travels: out of a promise
// chain, through `.catch` handlers, across `Promise.all`, into an audit mapper,
// into a log line. At every one of those boundaries something can be lost — the
// hop position flattened to null, the depth recomputed, the redirect status
// rewritten to a synthetic one, the structured error downgraded to a string.
//
// This suite pins the propagated error end to end:
//   1. `hopIndex` and `chainDepth` describe the exact point in the chain.
//   2. The status codes surface unaltered — the served redirect status on each
//      hop, and a null HTTP status on the result (a refusal is not an HTTP
//      outcome and must never be given a fabricated one).
//   3. Both survive re-throws, handler boundaries, aggregation and mapping
//      byte-for-byte.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  refusalDedupKey,
  RetrievalRefusedError,
  MAX_REDIRECTS,
  type FetchResult,
  type RefusalCode,
  type RefusalDiagnostics,
  type RefusalStage,
} from "@/modules/steward-research/lib/fetch-adapter.server";
import {
  redirectHopEvents,
  REDIRECT_REFUSED_EVENT,
  REDIRECT_FOLLOWED_EVENT,
} from "@/modules/steward-research/lib/redirect-audit";

afterEach(() => {
  vi.restoreAllMocks();
});

const OK_BODY = "<html><title>Report</title></html>";

interface Route {
  location?: string;
  status?: number;
  body?: string;
}

function stubWire(
  routes: Record<string, Route>,
  dns: (name: string) => string[] = () => ["93.184.216.34"],
) {
  const served: Array<{ url: string; status: number }> = [];

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal?.aborted) return Promise.reject(signal.reason ?? new Error("aborted"));

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));

    const status = route.status ?? (route.location ? 302 : 200);
    served.push({ url, status });
    const headers: Record<string, string> = { "content-type": "text/html" };
    if (route.location) headers["location"] = route.location;
    return Promise.resolve(
      new Response(route.body ?? (route.location ? "<html>redirecting</html>" : OK_BODY), {
        status,
        headers,
      }),
    );
  });

  return served;
}

/** Build a chain of `hops` redirects ending in `last`, with a fixed status. */
function chainRoutes(hops: string[], last: Route, status = 302): Record<string, Route> {
  const routes: Record<string, Route> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? { location: next, status } : last;
  });
  return routes;
}

/** The refusal diagnostics, asserted present. */
function diagnosticsOf(result: FetchResult): RefusalDiagnostics {
  expect(result.refused).toBe(true);
  expect(result.diagnostics).toBeDefined();
  return result.diagnostics!;
}

/** Reconstruct an error from a result, as a handler downstream would. */
function toError(d: RefusalDiagnostics): RetrievalRefusedError {
  return new RetrievalRefusedError(d.reason, d.url, d.code, d.stage, d.hopIndex, d.chainDepth);
}

// ---------------------------------- 1. Position across chain shapes
describe("propagated refusal carries the correct hopIndex and chainDepth", () => {
  const causes: Array<{ name: string; target: string; code: RefusalCode; stage: RefusalStage; dns?: (n: string) => string[] }> = [
    { name: "private IP", target: "https://10.0.0.5/admin", code: "private_host", stage: "redirect_resolution" },
    { name: "internal name", target: "https://vault.internal/keys", code: "private_host", stage: "redirect_resolution" },
    { name: "downgrade", target: "http://plain.example/x", code: "redirect_downgrade", stage: "redirect_resolution" },
    { name: "non-HTTP scheme", target: "file:///etc/passwd", code: "unsupported_scheme", stage: "redirect_resolution" },
    {
      name: "DNS rebind",
      target: "https://rebind.example/x",
      code: "dns_private_address",
      stage: "dns_resolution",
      dns: (n) => (n.startsWith("rebind") ? ["10.1.2.3"] : ["93.184.216.34"]),
    },
  ];

  for (const cause of causes) {
    for (const followed of [0, 1, 2, 3, 4]) {
      it(`positions a ${cause.name} refusal at hop ${followed} after ${followed} followed hop(s)`, async () => {
        const admitted = Array.from({ length: followed + 1 }, (_, i) => `https://a${i}.example/x`);
        stubWire(
          {
            ...chainRoutes(admitted, { location: cause.target }),
            [cause.target]: { body: "SHOULD NEVER BE SERVED" },
          },
          cause.dns,
        );

        const result = await fetchSource(admitted[0]!);
        const d = diagnosticsOf(result);

        expect(d.code).toBe(cause.code);
        expect(d.stage).toBe(cause.stage);
        expect(d.hopIndex).toBe(followed);
        expect(d.chainDepth).toBe(followed);
        // Depth agrees with the audit trail, independently counted.
        expect(result.hops.filter((h) => h.outcome === "followed")).toHaveLength(followed);
        expect(d.dedupKey).toBe(refusalDedupKey(d.code, d.stage, d.url));
      });
    }
  }

  it("positions a redirect loop at the repeating hop", async () => {
    const a = "https://loop.example/a";
    const b = "https://loop.example/b";
    stubWire({ [a]: { location: b }, [b]: { location: a } });

    const d = diagnosticsOf(await fetchSource(a));
    expect(d.code).toBe("redirect_loop");
    expect(d.hopIndex).toBe(1);
    expect(d.chainDepth).toBe(1);
  });

  it("positions a budget refusal at the hop that exceeds MAX_REDIRECTS", async () => {
    const hops = Array.from({ length: MAX_REDIRECTS + 3 }, (_, i) => `https://h${i}.example/x`);
    stubWire(chainRoutes(hops, { body: OK_BODY }));

    const d = diagnosticsOf(await fetchSource(hops[0]!));
    expect(d.code).toBe("redirect_limit");
    expect(d.hopIndex).toBe(MAX_REDIRECTS);
    expect(d.chainDepth).toBe(MAX_REDIRECTS);
  });

  it("leaves hopIndex null for a refusal decided before the chain begins", async () => {
    stubWire({});
    // Origin admission is decided before any hop exists, so it reaches the
    // caller as a throw rather than a result — with no chain position.
    await fetchSource("http://10.0.0.7/internal").then(
      () => expect.unreachable("origin admission refusal was not raised"),
      (err) => {
        expect(isRetrievalRefusal(err)).toBe(true);
        const refusal = err as RetrievalRefusedError;
        expect(refusal.hopIndex).toBeNull();
        expect(refusal.chainDepth).toBe(0);
        expect(refusal.diagnostics.stage).toBe("url_admission");
      },
    );
  });
});

// ---------------------------------- 2. Status codes are never rewritten
describe("status codes surface unaltered alongside the refusal", () => {
  for (const status of [301, 302, 303, 307, 308]) {
    it(`preserves the served ${status} on every hop of the audit trail`, async () => {
      const admitted = ["https://a0.example/x", "https://a1.example/x"];
      const refused = "https://vault.internal/keys";
      const served = stubWire(
        {
          ...chainRoutes(admitted, { location: refused, status }, status),
          [refused]: { body: "SHOULD NEVER BE SERVED" },
        },
      );

      const result = await fetchSource(admitted[0]!);
      const d = diagnosticsOf(result);

      // Every hop reports the status the origin actually sent.
      expect(result.hops.map((h) => h.status)).toEqual(admitted.map(() => status));
      expect(served.map((s) => s.status)).toEqual(admitted.map(() => status));
      // The refused hop is the last, and it is positioned where the
      // diagnostics say it is.
      const refusedHop = result.hops.at(-1)!;
      expect(refusedHop.outcome).toBe("refused");
      expect(result.hops.indexOf(refusedHop)).toBe(d.hopIndex);
      expect(refusedHop.status).toBe(status);
      // A refusal is not an HTTP outcome: no fabricated status is invented.
      expect(result.status).toBeNull();
    });
  }

  it("never fabricates an HTTP status for any refusal cause", async () => {
    const cases: Array<[string, Record<string, Route>]> = [
      ["https://a0.example/x", { "https://a0.example/x": { location: "https://10.0.0.1/x" } }],
      ["https://b0.example/x", { "https://b0.example/x": { location: "file:///etc/passwd" } }],
      ["https://c0.example/x", { "https://c0.example/x": { location: "http://plain.example/x" } }],
    ];

    for (const [entry, routes] of cases) {
      stubWire(routes);
      const result = await fetchSource(entry);
      expect(result.status).toBeNull();
      expect(result.bytes).toBe(0);
      expect(diagnosticsOf(result).code).not.toBe("transport_error");
      vi.restoreAllMocks();
    }
  });

  it("keeps a followed hop's status distinct from the refused hop's status", async () => {
    const a0 = "https://a0.example/x";
    const a1 = "https://a1.example/x";
    const refused = "https://192.168.0.4/panel";
    stubWire({
      [a0]: { location: a1, status: 301 },
      [a1]: { location: refused, status: 307 },
      [refused]: { body: "SHOULD NEVER BE SERVED" },
    });

    const result = await fetchSource(a0);
    expect(result.hops.map((h) => [h.outcome, h.status])).toEqual([
      ["followed", 301],
      ["refused", 307],
    ]);
    expect(diagnosticsOf(result).hopIndex).toBe(1);
  });
});

// ---------------------------------- 3. Boundaries do not alter the record
describe("hopIndex, chainDepth and status survive promise and handler boundaries", () => {
  async function refuseAt(followed: number) {
    const admitted = Array.from({ length: followed + 1 }, (_, i) => `https://a${i}.example/x`);
    const refused = "https://vault.internal/keys";
    stubWire({
      ...chainRoutes(admitted, { location: refused, status: 308 }, 308),
      [refused]: { body: "SHOULD NEVER BE SERVED" },
    });
    const result = await fetchSource(admitted[0]!);
    return { result, diagnostics: diagnosticsOf(result), followed };
  }

  it("is unchanged after a re-throw through nested async frames", async () => {
    const { diagnostics, followed } = await refuseAt(2);
    const original = toError(diagnostics);

    const inner = async () => {
      throw original;
    };
    const middle = async () => {
      try {
        await inner();
      } catch (err) {
        throw err;
      }
    };
    const outer = async () => middle();

    await outer().then(
      () => expect.unreachable("refusal did not propagate"),
      (err) => {
        expect(isRetrievalRefusal(err)).toBe(true);
        expect(err).toBe(original);
        expect((err as RetrievalRefusedError).diagnostics).toEqual(diagnostics);
        expect((err as RetrievalRefusedError).hopIndex).toBe(followed);
        expect((err as RetrievalRefusedError).chainDepth).toBe(followed);
      },
    );
  });

  it("is unchanged after passing through catch/finally handlers", async () => {
    const { diagnostics } = await refuseAt(3);
    const original = toError(diagnostics);
    let finallyRan = false;

    const seen = await Promise.reject(original)
      .catch((err) => err)
      .finally(() => {
        finallyRan = true;
      });

    expect(finallyRan).toBe(true);
    expect(seen).toBe(original);
    expect((seen as RetrievalRefusedError).diagnostics).toEqual(diagnostics);
  });

  it("is unchanged when aggregated by Promise.all and Promise.allSettled", async () => {
    const { diagnostics } = await refuseAt(1);
    const original = toError(diagnostics);

    await Promise.all([Promise.resolve(1), Promise.reject(original)]).then(
      () => expect.unreachable("Promise.all resolved"),
      (err) => {
        expect(err).toBe(original);
        expect((err as RetrievalRefusedError).hopIndex).toBe(diagnostics.hopIndex);
      },
    );

    const settled = await Promise.allSettled([Promise.reject(original), Promise.resolve("ok")]);
    const rejected = settled[0] as PromiseRejectedResult;
    expect((rejected.reason as RetrievalRefusedError).diagnostics).toEqual(diagnostics);
  });

  it("is unchanged when carried as an AbortSignal reason", async () => {
    const { diagnostics } = await refuseAt(2);
    const original = toError(diagnostics);

    const controller = new AbortController();
    const derived = AbortSignal.any([controller.signal]);
    controller.abort(original);

    expect(isRetrievalRefusal(controller.signal.reason)).toBe(true);
    expect(controller.signal.reason).toBe(original);
    expect((derived.reason as RetrievalRefusedError).diagnostics).toEqual(diagnostics);
  });

  it("re-attribution to a hop URL never moves an already-positioned refusal", async () => {
    const { diagnostics, followed } = await refuseAt(2);
    const original = toError(diagnostics);

    // A downstream handler re-attributes and re-positions; the deepest
    // decision must win, so the position is untouched.
    const moved = original.withChainPosition(0, 0);
    expect(moved).toBe(original);
    expect(moved.hopIndex).toBe(followed);

    const readdressed = original.withUrl("https://other.example/z");
    expect(readdressed.hopIndex).toBe(followed);
    expect(readdressed.chainDepth).toBe(followed);
    expect(readdressed.code).toBe(original.code);
    expect(readdressed.stage).toBe(original.stage);
  });

  it("survives serialisation into an audit event without losing position or status", async () => {
    const { result, diagnostics, followed } = await refuseAt(2);

    const events = redirectHopEvents("mission-1", "https://a0.example/x", result.hops);
    expect(events).toHaveLength(result.hops.length);
    expect(events.filter((e) => e.name === REDIRECT_FOLLOWED_EVENT)).toHaveLength(followed);

    const refusedEvent = events.at(-1)!;
    expect(refusedEvent.name).toBe(REDIRECT_REFUSED_EVENT);
    const payload = refusedEvent.payload as Record<string, unknown>;
    // Event position matches the diagnostics position, and the served status
    // is carried through the mapper unmodified.
    expect(payload["hopIndex"]).toBe(diagnostics.hopIndex);
    expect(payload["status"]).toBe(308);
    expect(payload["outcome"]).toBe("refused");
    expect(payload["reason"]).toBe(diagnostics.reason);

    // A JSON round trip (as a log sink performs) preserves every field.
    const roundTripped = JSON.parse(JSON.stringify(diagnostics)) as RefusalDiagnostics;
    expect(roundTripped).toEqual(diagnostics);
  });

  it("keeps position and status stable across repeated refusals at different depths", async () => {
    const depths = [0, 1, 2, 3];
    const results: Array<{ depth: number; diagnostics: RefusalDiagnostics; result: FetchResult }> =
      [];
    for (const depth of depths) {
      const { diagnostics, result } = await refuseAt(depth);
      vi.restoreAllMocks();
      results.push({ depth, diagnostics, result });
    }

    for (const { depth, diagnostics, result } of results) {
      expect(diagnostics.hopIndex).toBe(depth);
      expect(diagnostics.chainDepth).toBe(depth);
      expect(result.status).toBeNull();
      expect(result.hops.at(-1)!.status).toBe(308);
    }
  });
});
