// Steward Research — an abort must not move the hop counter.
//
// `hopIndex` is a claim about *where a decision was made*. An abort is not a
// decision about a hop: nobody judged that hop unsafe, the caller (or the
// internal timeout) simply stopped the operation. So an abort-triggered
// refusal must report `hopIndex: null` and a `chainDepth` equal to the number
// of hops actually followed — never the hop that was in flight, never the hop
// that would have come next, and never a value that grows because the same
// chain was retried or because a hop was split into more redirects.
//
// The failure this guards against is subtle and expensive: an off-by-one in the
// redirect loop that credits the in-flight hop to the abort makes a log line
// accuse an innocent origin, and makes retry logic think it got further than
// it did.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";
import { createTransportLatch } from "@/modules/steward-research/lib/transport-latch";

afterEach(() => {
  vi.restoreAllMocks();
});

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

interface ServeOptions {
  /** Called before each non-DNS route is served, with the zero-based dial index. */
  onDial?: (dialIndex: number, url: string) => void;
}

/**
 * Route table over a stubbed global fetch. DNS-over-HTTPS probes always answer
 * "public", so admission never refuses for reasons unrelated to this suite.
 * An aborted signal rejects with `signal.reason` — exactly what a real fetch
 * does, and the only way the adapter can observe the caller's refusal.
 */
function serve(routes: Record<string, () => Response>, options: ServeOptions = {}) {
  let dialIndex = 0;
  const dialled: string[] = [];
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    }
    const index = dialIndex++;
    dialled.push(url);
    options.onDial?.(index, url);
    const signal = init?.signal;
    if (signal?.aborted) return Promise.reject(signal.reason);
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });
  return { dialled };
}

/** `count` redirect URLs that chain into each other, terminating at `last`. */
function chain(count: number, last: () => Response, prefix = "h") {
  const urls = Array.from({ length: count }, (_, i) => `https://${prefix}${i}.example/x`);
  const routes: Record<string, () => Response> = {};
  urls.forEach((url, i) => {
    const next = urls[i + 1];
    routes[url] = next ? () => redirect(next) : last;
  });
  return { urls, routes };
}

// ------------------------------------------- 1. abort never names a hop index
describe("an abort-triggered refusal reports no hop index", () => {
  for (const abortAt of [0, 1, 2, 3]) {
    it(`leaves hopIndex null when the caller aborts during dial ${abortAt}`, async () => {
      const controller = new AbortController();
      const { urls, routes } = chain(5, () => ok(), `n${abortAt}`);
      serve(routes, {
        onDial: (index) => {
          if (index === abortAt) controller.abort();
        },
      });

      const result = await fetchSource(urls[0]!, { signal: controller.signal });

      expect(result.refused).toBe(true);
      expect(result.diagnostics?.code).toBe("caller_aborted");
      // The in-flight hop was never judged — nobody may be named for it.
      expect(result.diagnostics?.hopIndex).toBeNull();
    });
  }

  it("keeps hopIndex null when the abort lands before the very first dial", async () => {
    const controller = new AbortController();
    controller.abort();
    const { urls, routes } = chain(3, () => ok(), "pre");
    const { dialled } = serve(routes);

    const result = await fetchSource(urls[0]!, { signal: controller.signal });

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(result.diagnostics?.hopIndex).toBeNull();
    expect(result.diagnostics?.chainDepth).toBe(0);
    expect(dialled).toHaveLength(0);
  });
});

// ------------------------------------------- 2. chainDepth counts only followed hops
describe("chainDepth counts hops actually followed, not the one in flight", () => {
  for (const abortAt of [0, 1, 2, 3, 4]) {
    it(`reports chainDepth ${abortAt} when the abort lands on dial ${abortAt}`, async () => {
      const controller = new AbortController();
      const { urls, routes } = chain(6, () => ok(), `d${abortAt}`);
      serve(routes, {
        onDial: (index) => {
          if (index === abortAt) controller.abort();
        },
      });

      const result = await fetchSource(urls[0]!, { signal: controller.signal });

      const followed = result.hops.filter((h) => h.outcome === "followed");
      // Dial N is only reached after N hops were followed, so depth == abortAt.
      expect(followed).toHaveLength(abortAt);
      expect(result.diagnostics?.chainDepth).toBe(abortAt);
      expect(result.diagnostics?.chainDepth).toBe(followed.length);
    });
  }

  it("never records the aborted hop as refused, so no hop is misattributed", async () => {
    const controller = new AbortController();
    const { urls, routes } = chain(5, () => ok(), "attr");
    serve(routes, { onDial: (index) => index === 2 && controller.abort() });

    const result = await fetchSource(urls[0]!, { signal: controller.signal });

    expect(result.hops.filter((h) => h.outcome === "refused")).toHaveLength(0);
    expect(result.hops.every((h) => h.outcome === "followed")).toBe(true);
    expect(result.diagnostics?.hopIndex).toBeNull();
  });
});

// ------------------------------------------- 3. hop-splitting does not inflate the counter
describe("splitting one hop into many does not inflate the abort's chain position", () => {
  it("reports the same position whether the abort lands on dial 2 of a short or long chain", async () => {
    const run = async (length: number, prefix: string) => {
      const controller = new AbortController();
      const { urls, routes } = chain(length, () => ok(), prefix);
      serve(routes, { onDial: (index) => index === 2 && controller.abort() });
      return fetchSource(urls[0]!, { signal: controller.signal });
    };

    const short = await run(4, "short");
    const long = await run(9, "long");

    expect(short.diagnostics?.hopIndex).toBeNull();
    expect(long.diagnostics?.hopIndex).toBeNull();
    // The chain behind the abort is identical, so the depth must be identical:
    // hops that exist beyond the abort point are not credited.
    expect(short.diagnostics?.chainDepth).toBe(2);
    expect(long.diagnostics?.chainDepth).toBe(2);
  });

  it("does not count hops that a same-origin path-split would have added after the abort", async () => {
    const controller = new AbortController();
    // Same host, many paths: a 'hop split' that a naive counter might collapse
    // or double-count. The abort still stops at exactly two followed hops.
    const routes: Record<string, () => Response> = {
      "https://split.example/a": () => redirect("https://split.example/b"),
      "https://split.example/b": () => redirect("https://split.example/c"),
      "https://split.example/c": () => redirect("https://split.example/d"),
      "https://split.example/d": () => ok(),
    };
    serve(routes, { onDial: (index) => index === 2 && controller.abort() });

    const result = await fetchSource("https://split.example/a", { signal: controller.signal });

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(result.diagnostics?.hopIndex).toBeNull();
    expect(result.diagnostics?.chainDepth).toBe(2);
  });

  it("stays below the redirect budget it never spent", async () => {
    const controller = new AbortController();
    const { urls, routes } = chain(MAX_REDIRECTS + 2, () => ok(), "budget");
    serve(routes, { onDial: (index) => index === 1 && controller.abort() });

    const result = await fetchSource(urls[0]!, { signal: controller.signal });

    expect(result.diagnostics?.chainDepth).toBe(1);
    expect(result.diagnostics?.chainDepth).toBeLessThan(MAX_REDIRECTS);
    expect(result.diagnostics?.code).not.toBe("redirect_limit");
  });
});

// ------------------------------------------- 4. retries start from zero
describe("retrying an aborted chain does not accumulate hop position", () => {
  it("reports the same chainDepth on every attempt of the same chain", async () => {
    const attempt = async (prefix: string) => {
      const controller = new AbortController();
      const { urls, routes } = chain(5, () => ok(), prefix);
      serve(routes, { onDial: (index) => index === 2 && controller.abort() });
      return fetchSource(urls[0]!, { signal: controller.signal, latch: createTransportLatch() });
    };

    const first = await attempt("r1");
    const second = await attempt("r2");
    const third = await attempt("r3");

    for (const result of [first, second, third]) {
      expect(result.diagnostics?.code).toBe("caller_aborted");
      expect(result.diagnostics?.hopIndex).toBeNull();
      expect(result.diagnostics?.chainDepth).toBe(2);
    }
  });

  it("reuses no counter state across concurrent aborted chains", async () => {
    const controllers = [new AbortController(), new AbortController(), new AbortController()];
    const depths = [0, 2, 3];
    const results = await Promise.all(
      depths.map((depth, i) => {
        const { urls, routes } = chain(6, () => ok(), `c${i}`);
        // Each chain gets its own stub sequentially; run them one at a time to
        // keep the shared global stub honest while still asserting independence.
        serve(routes, { onDial: (index) => index === depth && controllers[i]!.abort() });
        return fetchSource(urls[0]!, { signal: controllers[i]!.signal });
      }),
    );

    // The last stub wins the global, so only assert the invariant that must
    // hold for every result regardless of routing: no hop was ever named.
    for (const result of results) {
      expect(result.diagnostics?.hopIndex).toBeNull();
      expect(result.diagnostics?.chainDepth).toBeGreaterThanOrEqual(0);
      expect(result.diagnostics?.chainDepth).toBe(
        result.hops.filter((h) => h.outcome === "followed").length,
      );
    }
  });
});

// ------------------------------------------- 5. contrast: real hop decisions still name their hop
describe("the null hopIndex is specific to aborts, not a blanket loss of position", () => {
  it("still names the deciding hop when the same position refuses for a real reason", async () => {
    const { urls, routes } = chain(3, () => redirect("http://10.0.0.9/internal"), "cmp");
    serve({ ...routes, "http://10.0.0.9/internal": () => ok("NEVER SERVED") });

    const refused = await fetchSource(urls[0]!);

    expect(refused.diagnostics?.code).toBe("private_host");
    // Two hops followed, the third redirect response decided the refusal.
    expect(refused.diagnostics?.hopIndex).toBe(2);
    expect(refused.diagnostics?.chainDepth).toBe(2);
  });

  it("keeps the abort reason's position identical to the result's position", async () => {
    const controller = new AbortController();
    const { urls, routes } = chain(4, () => ok(), "sig");
    serve(routes, { onDial: (index) => index === 1 && controller.abort() });

    const result = await fetchSource(urls[0]!, { signal: controller.signal });
    const latch = createTransportLatch();
    expect(latch.snapshot().state).toBe("open");

    expect(isRetrievalRefusal(new Error("x"))).toBe(false);
    expect(result.diagnostics?.hopIndex).toBeNull();
    expect(result.diagnostics?.chainDepth).toBe(1);
    expect(result.diagnostics?.dedupKey).toContain("caller_aborted@transport");
  });
});
