// Steward Research — a successful branch must not colour the next abort.
//
// "Hop splitting" is what happens when one logical step becomes several real
// redirects: a load balancer bounces to a regional host, a mirror answers, a
// path is split into /a -> /a/b -> /a/b/c. Retrieval logic that keeps any state
// across those splits — a shared counter, a memoised "furthest hop reached", a
// cache of resolved branches — will leak the *successful* branch's progress
// into the diagnostics of a later abort.
//
// The invariant under test: no matter how many branches succeeded before it,
// an abort still reports `hopIndex: null` and a `chainDepth` equal only to the
// hops that operation itself followed.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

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
  onDial?: (dialIndex: number, url: string) => void;
}

/** Stubbed wire; DoH always answers "public" so admission stays out of the way. */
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

/** A chain of `count` redirects under one prefix, terminating in `last`. */
function chain(count: number, last: () => Response, prefix: string) {
  const urls = Array.from({ length: count }, (_, i) => `https://${prefix}${i}.example/x`);
  const routes: Record<string, () => Response> = {};
  urls.forEach((url, i) => {
    const next = urls[i + 1];
    routes[url] = next ? () => redirect(next) : last;
  });
  return { urls, routes };
}

const followedCount = (result: Awaited<ReturnType<typeof fetchSource>>) =>
  result.hops.filter((h) => h.outcome === "followed").length;

// -------------------------------------- 1. success first, abort second
describe("a completed branch leaves no residue in a later abort", () => {
  it("reports depth from the aborted run only, not the run that succeeded", async () => {
    // Branch A: four redirects, followed all the way to a 200.
    const a = chain(5, () => ok("<html><title>A</title></html>"), "brancha");
    serve(a.routes);
    const success = await fetchSource(a.urls[0]!, {});
    vi.restoreAllMocks();

    expect(success.refused).toBeFalsy();
    expect(followedCount(success)).toBe(4);

    // Branch B: same shape, aborted on the second dial.
    const controller = new AbortController();
    const b = chain(5, () => ok(), "branchb");
    serve(b.routes, { onDial: (index) => index === 1 && controller.abort() });
    const aborted = await fetchSource(b.urls[0]!, { signal: controller.signal });

    expect(aborted.diagnostics?.code).toBe("caller_aborted");
    expect(aborted.diagnostics?.hopIndex).toBeNull();
    // Branch A's four hops must not appear here.
    expect(aborted.diagnostics?.chainDepth).toBe(1);
    expect(followedCount(aborted)).toBe(1);
  });

  it("gives the same diagnostics whether or not a branch succeeded first", async () => {
    const runAbort = async (prefix: string) => {
      const controller = new AbortController();
      const { urls, routes } = chain(4, () => ok(), prefix);
      serve(routes, { onDial: (index) => index === 2 && controller.abort() });
      const res = await fetchSource(urls[0]!, { signal: controller.signal });
      vi.restoreAllMocks();
      return res;
    };

    const cold = await runAbort("cold");

    const warm = chain(4, () => ok(), "warm");
    serve(warm.routes);
    await fetchSource(warm.urls[0]!, {});
    vi.restoreAllMocks();
    const afterSuccess = await runAbort("aftersuccess");

    expect(cold.diagnostics?.hopIndex).toBeNull();
    expect(afterSuccess.diagnostics?.hopIndex).toBeNull();
    expect(afterSuccess.diagnostics?.chainDepth).toBe(cold.diagnostics?.chainDepth);
    expect(afterSuccess.diagnostics?.chainDepth).toBe(2);
  });

  it("does not carry a successful deep chain's depth into an abort before the first dial", async () => {
    const deep = chain(MAX_REDIRECTS + 1, () => ok(), "deep");
    serve(deep.routes);
    const success = await fetchSource(deep.urls[0]!, {});
    vi.restoreAllMocks();
    expect(followedCount(success)).toBe(MAX_REDIRECTS);

    const controller = new AbortController();
    controller.abort();
    const later = chain(3, () => ok(), "later");
    const { dialled } = serve(later.routes);
    const aborted = await fetchSource(later.urls[0]!, { signal: controller.signal });

    expect(aborted.diagnostics?.hopIndex).toBeNull();
    expect(aborted.diagnostics?.chainDepth).toBe(0);
    expect(dialled).toHaveLength(0);
  });
});

// -------------------------------------- 2. splitting inside one operation
describe("splitting a step into extra redirects does not move the counter", () => {
  it("counts a load-balancer bounce as the hops actually followed, no more", async () => {
    const controller = new AbortController();
    // /entry succeeds through a regional bounce, then the deeper leg is aborted.
    const routes: Record<string, () => Response> = {
      "https://lb.example/entry": () => redirect("https://lb-au.example/entry"),
      "https://lb-au.example/entry": () => redirect("https://lb-au.example/entry/v2"),
      "https://lb-au.example/entry/v2": () => redirect("https://lb-au.example/entry/v2/final"),
      "https://lb-au.example/entry/v2/final": () => ok(),
    };
    serve(routes, { onDial: (index) => index === 3 && controller.abort() });

    const result = await fetchSource("https://lb.example/entry", { signal: controller.signal });

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(result.diagnostics?.hopIndex).toBeNull();
    expect(result.diagnostics?.chainDepth).toBe(3);
    expect(followedCount(result)).toBe(3);
  });

  it("keeps depth identical when the same journey is split into more redirects", async () => {
    // Two graphs reach the same abort point; one splits the journey into more
    // physical redirects *after* the abort point. Depth must not differ.
    const run = async (routes: Record<string, () => Response>, start: string) => {
      const controller = new AbortController();
      serve(routes, { onDial: (index) => index === 2 && controller.abort() });
      const res = await fetchSource(start, { signal: controller.signal });
      vi.restoreAllMocks();
      return res;
    };

    const flat = await run(
      {
        "https://split.example/1": () => redirect("https://split.example/2"),
        "https://split.example/2": () => redirect("https://split.example/3"),
        "https://split.example/3": () => ok(),
      },
      "https://split.example/1",
    );

    const deep = await run(
      {
        "https://split2.example/1": () => redirect("https://split2.example/2"),
        "https://split2.example/2": () => redirect("https://split2.example/3"),
        "https://split2.example/3": () => redirect("https://split2.example/4"),
        "https://split2.example/4": () => redirect("https://split2.example/5"),
        "https://split2.example/5": () => ok(),
      },
      "https://split2.example/1",
    );

    expect(flat.diagnostics?.hopIndex).toBeNull();
    expect(deep.diagnostics?.hopIndex).toBeNull();
    expect(flat.diagnostics?.chainDepth).toBe(2);
    expect(deep.diagnostics?.chainDepth).toBe(2);
  });

  it("never names the branch that succeeded as the refused hop", async () => {
    const controller = new AbortController();
    const routes: Record<string, () => Response> = {
      "https://named.example/a": () => redirect("https://named-cdn.example/a"),
      "https://named-cdn.example/a": () => redirect("https://named-cdn.example/b"),
      "https://named-cdn.example/b": () => ok(),
    };
    serve(routes, { onDial: (index) => index === 2 && controller.abort() });

    const result = await fetchSource("https://named.example/a", { signal: controller.signal });

    expect(result.hops.some((h) => h.outcome === "refused")).toBe(false);
    expect(result.hops.every((h) => h.outcome === "followed")).toBe(true);
    expect(result.diagnostics?.hopIndex).toBeNull();
    expect(result.diagnostics?.chainDepth).toBe(followedCount(result));
  });
});

// -------------------------------------- 3. repeated and interleaved runs
describe("repeated and interleaved branches keep diagnostics per-operation", () => {
  it("stays stable across alternating success/abort cycles", async () => {
    const depths: Array<number | null | undefined> = [];

    for (let cycle = 0; cycle < 4; cycle += 1) {
      const good = chain(4, () => ok(), `cycleok${cycle}`);
      serve(good.routes);
      const success = await fetchSource(good.urls[0]!, {});
      vi.restoreAllMocks();
      expect(success.refused).toBeFalsy();

      const controller = new AbortController();
      const bad = chain(4, () => ok(), `cycleabort${cycle}`);
      serve(bad.routes, { onDial: (index) => index === 1 && controller.abort() });
      const aborted = await fetchSource(bad.urls[0]!, { signal: controller.signal });
      vi.restoreAllMocks();

      expect(aborted.diagnostics?.hopIndex).toBeNull();
      depths.push(aborted.diagnostics?.chainDepth);
    }

    // No drift: every cycle reports the same depth, never an accumulating one.
    expect(depths).toEqual([1, 1, 1, 1]);
  });

  it("isolates a concurrent abort from a concurrent success", async () => {
    const controller = new AbortController();
    const routes: Record<string, () => Response> = {
      "https://conc-ok.example/1": () => redirect("https://conc-ok.example/2"),
      "https://conc-ok.example/2": () => redirect("https://conc-ok.example/3"),
      "https://conc-ok.example/3": () => ok(),
      "https://conc-ab.example/1": () => redirect("https://conc-ab.example/2"),
      "https://conc-ab.example/2": () => redirect("https://conc-ab.example/3"),
      "https://conc-ab.example/3": () => ok(),
    };
    serve(routes, {
      onDial: (_index, url) => {
        // Abort the second operation only, once it is one hop in.
        if (url === "https://conc-ab.example/2") controller.abort();
      },
    });

    const [success, aborted] = await Promise.all([
      fetchSource("https://conc-ok.example/1", {}),
      fetchSource("https://conc-ab.example/1", { signal: controller.signal }),
    ]);

    expect(success.refused).toBeFalsy();
    expect(followedCount(success)).toBe(2);

    expect(aborted.diagnostics?.code).toBe("caller_aborted");
    expect(aborted.diagnostics?.hopIndex).toBeNull();
    expect(aborted.diagnostics?.chainDepth).toBe(followedCount(aborted));
    expect(aborted.diagnostics!.chainDepth).toBeLessThanOrEqual(2);
  });

  it("still names a hop when a real refusal follows a successful branch", async () => {
    const good = chain(3, () => ok(), "prerefusal");
    serve(good.routes);
    await fetchSource(good.urls[0]!, {});
    vi.restoreAllMocks();

    // Contrast: a genuine admission decision after a success must still be
    // attributed to its hop — the null hopIndex is specific to aborts.
    serve({
      "https://post.example/a": () => redirect("https://post.example/b"),
      "https://post.example/b": () => redirect("https://127.0.0.1/admin"),
    });
    const refused = await fetchSource("https://post.example/a", {});

    expect(refused.refused).toBe(true);
    expect(refused.diagnostics?.code).not.toBe("caller_aborted");
    expect(refused.diagnostics?.hopIndex).not.toBeNull();
  });
});
