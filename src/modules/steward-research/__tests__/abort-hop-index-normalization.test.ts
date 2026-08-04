// Steward Research — normalization must not move the hop counter.
//
// The same target can be written many ways: HTTPS://Host, host., host:443,
// per-cent-encoded paths, punycode vs. unicode labels, doubled slashes,
// differing query/fragment order. If the redirect loop counts "distinct URLs"
// or "distinct hosts" using raw strings, then two spellings of one target can
// be counted as two hops — or a mirror origin used on retry can look like a
// deeper chain than the first attempt.
//
// An abort must be immune to all of it:
//   - `hopIndex` stays null (an abort names nobody), and
//   - `chainDepth` equals the number of hops actually followed, regardless of
//     how those hops were spelled or which retry origin served them.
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

const ok = () =>
  new Response("<html><title>Report</title></html>", {
    status: 200,
    headers: { "content-type": "text/html" },
  });

/**
 * Canonical key for a dialled URL, so the fake server answers the same route
 * no matter which spelling the adapter used. This is deliberate: the test
 * server must NOT be the thing that distinguishes spellings — only the
 * adapter's own counter is under test.
 */
function canonical(raw: string): string {
  const u = new URL(raw);
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  const path = decodeURI(u.pathname).replace(/\/{2,}/g, "/").replace(/\/$/, "");
  return `${host}${path}`;
}

interface ServeOptions {
  onDial?: (dialIndex: number, url: string) => void;
}

/** Route table keyed by canonical target; DoH always answers "public". */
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
    const route = routes[canonical(url)];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });
  return { dialled };
}

/**
 * Build a chain whose Location headers use the supplied spellings. Every
 * spelling must resolve to the same canonical target as the plain form, so the
 * chain length is fixed at `spellings.length` hops regardless of cosmetics.
 */
function spelledChain(spellings: string[]) {
  const start = "https://norm-start.example/a";
  const targets = spellings.map((_, i) => `https://norm-${i}.example/p${i}`);
  const routes: Record<string, () => Response> = {};

  routes[canonical(start)] = () => redirect(spellings[0]!);
  targets.forEach((target, i) => {
    const next = spellings[i + 1];
    routes[canonical(target)] = next ? () => redirect(next) : ok;
  });

  return { start, routes };
}

/** Spellings of `https://norm-<i>.example/p<i>` that all canonicalise alike. */
const spellingVariants = [
  (i: number) => `HTTPS://NORM-${i}.EXAMPLE/p${i}`, // uppercase scheme + host
  (i: number) => `https://norm-${i}.example.:443/p${i}`, // trailing dot + default port
  (i: number) => `https://norm-${i}.example//p${i}`, // doubled slash
  (i: number) => `https://norm-${i}.example/%70${i}`, // percent-encoded path
  (i: number) => `https://Norm-${i}.Example/p${i}/`, // mixed case + trailing slash
];

// ------------------------------------ 1. one target, many spellings, one hop
describe("differently spelled targets still count as one followed hop", () => {
  for (const [name, spell] of [
    ["an uppercase scheme and host", spellingVariants[0]!],
    ["a trailing dot and explicit :443", spellingVariants[1]!],
    ["a doubled slash in the path", spellingVariants[2]!],
    ["a percent-encoded path segment", spellingVariants[3]!],
    ["mixed case with a trailing slash", spellingVariants[4]!],
  ] as const) {
    it(`keeps hopIndex null and depth at the abort point with ${name}`, async () => {
      const controller = new AbortController();
      const spellings = [spell(0), spell(1), spell(2)];
      const { start, routes } = spelledChain(spellings);
      const { dialled } = serve(routes, {
        onDial: (index) => {
          if (index === 2) controller.abort();
        },
      });

      const result = await fetchSource(start, { signal: controller.signal });

      expect(result.refused).toBe(true);
      expect(result.diagnostics?.code).toBe("caller_aborted");
      expect(result.diagnostics?.hopIndex).toBeNull();
      // Two hops were followed before the aborted third dial — no spelling
      // may add a phantom hop.
      expect(result.diagnostics?.chainDepth).toBe(2);
      expect(result.hops.filter((h) => h.outcome === "followed")).toHaveLength(2);
      expect(dialled).toHaveLength(3);
    });
  }

  it("does not double-count a self-redirect written in a different spelling", async () => {
    const controller = new AbortController();
    // The hop redirects to *itself* under another spelling. The adapter must
    // treat it as one further hop (or refuse as a loop) — never as two hops,
    // and never as a hop the abort can be blamed on.
    const routes: Record<string, () => Response> = {
      "self.example/x": () => redirect("HTTPS://SELF.EXAMPLE/x/"),
    };
    serve(routes, { onDial: (index) => index === 1 && controller.abort() });

    const result = await fetchSource("https://self.example/x", { signal: controller.signal });

    expect(result.diagnostics?.hopIndex).toBeNull();
    expect(result.diagnostics?.chainDepth).toBe(
      result.hops.filter((h) => h.outcome === "followed").length,
    );
    expect(result.diagnostics!.chainDepth).toBeLessThanOrEqual(1);
  });
});

// ------------------------------------ 2. retry across differently spelled origins
describe("retrying against a differently spelled origin does not carry depth over", () => {
  const runChain = async (startSpelling: string, abortAt: number) => {
    const controller = new AbortController();
    const routes: Record<string, () => Response> = {
      "mirror.example/a": () => redirect("https://mirror.example/b"),
      "mirror.example/b": () => redirect("https://MIRROR.example/c"),
      "mirror.example/c": ok,
    };
    serve(routes, { onDial: (index) => index === abortAt && controller.abort() });
    return fetchSource(startSpelling, { signal: controller.signal });
  };

  it("reports identical diagnostics whichever spelling of the origin starts the run", async () => {
    const plain = await runChain("https://mirror.example/a", 1);
    vi.restoreAllMocks();
    const shouty = await runChain("HTTPS://MIRROR.EXAMPLE/a", 1);
    vi.restoreAllMocks();
    const dotted = await runChain("https://mirror.example.:443/a", 1);

    for (const result of [plain, shouty, dotted]) {
      expect(result.diagnostics?.code).toBe("caller_aborted");
      expect(result.diagnostics?.hopIndex).toBeNull();
      expect(result.diagnostics?.chainDepth).toBe(1);
    }
  });

  it("starts a retry from depth zero even when the retry uses a mirror host", async () => {
    const first = await runChain("https://mirror.example/a", 2);
    vi.restoreAllMocks();

    // A retry against a cosmetically different origin is a brand-new operation:
    // the previous attempt's depth must not leak into it.
    const controller = new AbortController();
    const routes: Record<string, () => Response> = {
      "mirror.example/a": () => redirect("https://mirror.example/b"),
      "mirror.example/b": ok,
    };
    serve(routes, { onDial: (index) => index === 0 && controller.abort() });
    const retry = await fetchSource("https://Mirror.Example./a", { signal: controller.signal });

    expect(first.diagnostics?.chainDepth).toBe(2);
    expect(retry.diagnostics?.hopIndex).toBeNull();
    expect(retry.diagnostics?.chainDepth).toBe(0);
  });
});

// ------------------------------------ 3. query, fragment and IDN cosmetics
describe("query, fragment and unicode host cosmetics do not shift the counter", () => {
  it("ignores query-string reordering and fragments when counting hops", async () => {
    const controller = new AbortController();
    const routes: Record<string, () => Response> = {
      "q.example/a": () => redirect("https://q.example/b?x=1&y=2#top"),
      "q.example/b": () => redirect("https://q.example/c?y=2&x=1#bottom"),
      "q.example/c": ok,
    };
    serve(routes, { onDial: (index) => index === 2 && controller.abort() });

    const result = await fetchSource("https://q.example/a?y=2&x=1", { signal: controller.signal });

    expect(result.diagnostics?.hopIndex).toBeNull();
    expect(result.diagnostics?.chainDepth).toBe(2);
  });

  it("treats a punycode host and its unicode spelling as the same single hop", async () => {
    const controller = new AbortController();
    const routes: Record<string, () => Response> = {
      "idn-start.example/a": () => redirect("https://xn--bcher-kva.example/p"),
      "xn--bcher-kva.example/p": () => redirect("https://bücher.example/p2"),
      "xn--bcher-kva.example/p2": ok,
    };
    serve(routes, { onDial: (index) => index === 2 && controller.abort() });

    const result = await fetchSource("https://idn-start.example/a", { signal: controller.signal });

    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(result.diagnostics?.hopIndex).toBeNull();
    expect(result.diagnostics?.chainDepth).toBe(2);
  });

  it("keeps the counter below the redirect budget when spellings vary every hop", async () => {
    const controller = new AbortController();
    const spellings = spellingVariants.map((spell, i) => spell(i));
    const { start, routes } = spelledChain(spellings);
    serve(routes, { onDial: (index) => index === 3 && controller.abort() });

    const result = await fetchSource(start, { signal: controller.signal });

    expect(result.diagnostics?.hopIndex).toBeNull();
    expect(result.diagnostics?.chainDepth).toBe(3);
    expect(result.diagnostics?.code).not.toBe("redirect_limit");
    expect(result.diagnostics!.chainDepth).toBeLessThan(MAX_REDIRECTS);
  });
});

// ------------------------------------ 4. contrast: normalization still refuses hostile targets
describe("normalization never hides a hostile target behind an abort", () => {
  it("names the deciding hop when a spelling resolves to a private host", async () => {
    const routes: Record<string, () => Response> = {
      "hostile.example/a": () => redirect("https://hostile.example/b"),
      // Uppercase + trailing dot spelling of a loopback literal alias.
      "hostile.example/b": () => redirect("https://LOCALHOST./admin"),
    };
    serve(routes);

    const result = await fetchSource("https://hostile.example/a", {});

    expect(result.refused).toBe(true);
    expect(result.diagnostics?.code).not.toBe("caller_aborted");
    // A real admission decision — a hop must be named.
    expect(result.diagnostics?.hopIndex).not.toBeNull();
  });
});
