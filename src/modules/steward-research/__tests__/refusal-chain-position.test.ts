// Steward Research — refusal diagnostics carry the chain position.
//
// A refusal code says *why*; the chain position says *where*. Without it, a
// refusal at hop 0 and a refusal at hop 4 of the same chain are indistinguishable
// in a log, which makes triage guesswork: was the origin hostile, or did an
// honest origin hand us off to something that was?
//
// Two fields answer that. `hopIndex` is the zero-based index of the redirect
// response the refusal was decided at — null when the decision happened outside
// a hop (origin admission, origin DNS, final admission, transport). `chainDepth`
// is how many hops were successfully followed before the refusal, so it is a
// count of trust extended, not of decisions made.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  RetrievalRefusedError,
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

function serve(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
) {
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    const url = String(input);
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
    return Promise.resolve(route());
  });
}

/** Chain of `hops` redirect URLs ending in `last`. */
function chainRoutes(hops: string[], last: () => Response): Record<string, () => Response> {
  const routes: Record<string, () => Response> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? () => redirect(next) : last;
  });
  return routes;
}

// ---------------------------------- 1. hopIndex tracks the deciding hop
describe("hopIndex names the redirect hop the refusal was decided at", () => {
  for (const depth of [0, 1, 2, 3, 4]) {
    it(`reports hopIndex ${depth} when hop ${depth} redirects to a private host`, async () => {
      const admitted = Array.from({ length: depth + 1 }, (_, i) => `https://a${i}.example/x`);
      const refused = "http://10.0.0.4/internal";
      serve({
        ...chainRoutes(admitted, () => redirect(refused)),
        [refused]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource(admitted[0]!);

      expect(result.refused).toBe(true);
      expect(result.diagnostics?.hopIndex).toBe(depth);
      expect(result.diagnostics?.chainDepth).toBe(depth);
      expect(result.diagnostics?.code).toBe("private_host");
      expect(result.diagnostics?.stage).toBe("redirect_resolution");
    });
  }

  it("agrees with the audit trail: chainDepth equals the followed hop count", async () => {
    const admitted = ["https://b0.example/x", "https://b1.example/x", "https://b2.example/x"];
    const refused = "https://vault.internal/keys";
    serve({
      ...chainRoutes(admitted, () => redirect(refused)),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource(admitted[0]!);

    const followed = result.hops.filter((h) => h.outcome === "followed");
    const refusedHops = result.hops.filter((h) => h.outcome === "refused");
    expect(followed).toHaveLength(2);
    expect(refusedHops).toHaveLength(1);
    expect(result.diagnostics?.chainDepth).toBe(followed.length);
    // The refusing hop is the one right after the last followed hop.
    expect(result.diagnostics?.hopIndex).toBe(followed.length);
    expect(refusedHops[0]!.from).toBe(admitted[2]);
  });

  it("carries the same position on the abort reason as on the result", async () => {
    const admitted = ["https://c0.example/x", "https://c1.example/x"];
    serve({
      ...chainRoutes(admitted, () => redirect("http://127.0.0.1/admin")),
      "http://127.0.0.1/admin": () => ok("SHOULD NEVER BE SERVED"),
    });

    let reason: unknown;
    vi.stubGlobal(
      "fetch",
      ((original) =>
        (input: RequestInfo | URL, init?: RequestInit) => {
          init?.signal?.addEventListener("abort", () => {
            reason = init.signal!.reason;
          });
          return (original as typeof fetch)(input, init);
        })(globalThis.fetch),
    );

    const result = await fetchSource(admitted[0]!);

    expect(result.refused).toBe(true);
    expect(isRetrievalRefusal(reason)).toBe(true);
    const err = reason as RetrievalRefusedError;
    expect(err.hopIndex).toBe(result.diagnostics?.hopIndex);
    expect(err.chainDepth).toBe(result.diagnostics?.chainDepth);
    expect(err.diagnostics).toEqual(result.diagnostics);
  });
});

// ---------------------------------- 2. Every mid-chain refusal code is positioned
describe("each refusal code reports its position in a multi-redirect chain", () => {
  it("positions a redirect loop at the hop that closed it", async () => {
    const start = "https://d0.example/x";
    serve({
      [start]: () => redirect("https://d1.example/x"),
      "https://d1.example/x": () => redirect("https://d2.example/x"),
      "https://d2.example/x": () => redirect(start),
    });

    const result = await fetchSource(start);

    expect(result.diagnostics?.code).toBe("redirect_loop");
    expect(result.diagnostics?.hopIndex).toBe(2);
    expect(result.diagnostics?.chainDepth).toBe(2);
  });

  it("positions a redirect-limit refusal exactly at the budget boundary", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 3; i++) {
      routes[`https://e${i}.example/x`] = () => redirect(`https://e${i + 1}.example/x`);
    }
    serve(routes);

    const result = await fetchSource("https://e0.example/x");

    expect(result.diagnostics?.code).toBe("redirect_limit");
    expect(result.diagnostics?.hopIndex).toBe(MAX_REDIRECTS);
    expect(result.diagnostics?.chainDepth).toBe(MAX_REDIRECTS);
  });

  it("positions a missing Location header at its hop", async () => {
    serve({
      "https://f0.example/x": () => redirect("https://f1.example/x"),
      "https://f1.example/x": () =>
        new Response("", { status: 302, headers: { "content-type": "text/html" } }),
    });

    const result = await fetchSource("https://f0.example/x");

    expect(result.diagnostics?.code).toBe("redirect_no_location");
    expect(result.diagnostics?.hopIndex).toBe(1);
    expect(result.diagnostics?.chainDepth).toBe(1);
  });

  it("positions an https→http downgrade at its hop", async () => {
    serve({
      "https://g0.example/x": () => redirect("https://g1.example/x"),
      "https://g1.example/x": () => redirect("https://g2.example/x"),
      "https://g2.example/x": () => redirect("http://plain.example/x"),
      "http://plain.example/x": () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource("https://g0.example/x");

    expect(result.diagnostics?.code).toBe("redirect_downgrade");
    expect(result.diagnostics?.hopIndex).toBe(2);
    expect(result.diagnostics?.chainDepth).toBe(2);
  });

  it("positions a hop-time DNS rebind at the hop that was re-resolved", async () => {
    const rebind = "https://rebind.example/data";
    serve(
      {
        "https://h0.example/x": () => redirect("https://h1.example/x"),
        "https://h1.example/x": () => redirect("https://h2.example/x"),
        "https://h2.example/x": () => redirect(rebind),
        [rebind]: () => ok("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["192.168.0.3"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://h0.example/x");

    expect(result.diagnostics?.code).toBe("dns_private_address");
    expect(result.diagnostics?.hopIndex).toBe(2);
    expect(result.diagnostics?.chainDepth).toBe(2);
  });

  it("positions a non-http Location scheme at its hop", async () => {
    serve({
      "https://i0.example/x": () => redirect("https://i1.example/x"),
      "https://i1.example/x": () => redirect("mailto:archive@example.org"),
    });

    const result = await fetchSource("https://i0.example/x");

    expect(result.diagnostics?.hopIndex).toBe(1);
    expect(result.diagnostics?.chainDepth).toBe(1);
    expect(result.diagnostics?.code).toBe("unsupported_scheme");
    expect(result.diagnostics?.stage).toBe("redirect_resolution");
  });
});

// ---------------------------------- 3. Refusals outside a hop
describe("refusals decided outside a redirect hop report hopIndex null", () => {
  // Origin-URL refusals are decided before the operation starts, so they throw
  // rather than resolve; the position they carry is "no hop, no depth".
  it("throws with null hopIndex and zero depth for an inadmissible origin URL", async () => {
    serve({});

    const err = await fetchSource("http://192.168.1.1/router").catch((e) => e);

    expect(isRetrievalRefusal(err)).toBe(true);
    expect((err as RetrievalRefusedError).diagnostics).toMatchObject({
      hopIndex: null,
      chainDepth: 0,
      stage: "url_admission",
      code: "private_host",
    });
  });

  it("throws with null hopIndex and zero depth for a non-http scheme", async () => {
    serve({});

    const err = await fetchSource("ftp://files.example/report.pdf").catch((e) => e);

    expect(isRetrievalRefusal(err)).toBe(true);
    expect((err as RetrievalRefusedError).hopIndex).toBeNull();
    expect((err as RetrievalRefusedError).chainDepth).toBe(0);
    expect((err as RetrievalRefusedError).code).toBe("unsupported_scheme");

  });

  it("reports depth travelled but null hopIndex for a transport failure mid-chain", async () => {
    const hops = ["https://j0.example/x", "https://j1.example/x", "https://j2.example/x"];
    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith("https://dns.google/resolve")) {
        return Promise.resolve(new Response("{}", { status: 200 }));
      }
      const i = hops.indexOf(url);
      if (i >= 0 && i < hops.length - 1) return Promise.resolve(redirect(hops[i + 1]!));
      return Promise.reject(new Error("socket hang up"));
    });

    const result = await fetchSource(hops[0]!);

    expect(result.refused).toBe(false);
    expect(result.diagnostics?.code).toBe("transport_error");
    expect(result.diagnostics?.hopIndex).toBeNull();
    // Two hops were followed before the transport gave out.
    expect(result.diagnostics?.chainDepth).toBe(2);
  });

  it("leaves diagnostics absent entirely on an admitted chain", async () => {
    const hops = ["https://k0.example/x", "https://k1.example/x"];
    serve(chainRoutes(hops, () => ok()));

    const result = await fetchSource(hops[0]!);

    expect(result.ok).toBe(true);
    expect(result.diagnostics).toBeUndefined();
    expect(result.hops.every((h) => h.outcome === "followed")).toBe(true);
  });
});

// ---------------------------------- 4. Position is stable and serialisable
describe("chain position is part of the serialisable diagnostics contract", () => {
  it("survives JSON round-tripping alongside code, stage and dedupKey", async () => {
    serve({
      "https://l0.example/x": () => redirect("https://l1.example/x"),
      "https://l1.example/x": () => redirect("http://10.10.10.10/x"),
      "http://10.10.10.10/x": () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource("https://l0.example/x");
    const round = JSON.parse(JSON.stringify(result.diagnostics));

    expect(round).toEqual({
      code: "private_host",
      stage: "redirect_resolution",
      reason: expect.any(String),
      url: expect.any(String),
      hopIndex: 1,
      chainDepth: 1,
      dedupKey: expect.any(String),
    });
  });

  it("keeps the dedupKey position-independent so one fact does not fan out", async () => {
    const target = "http://10.0.0.4/internal";
    // The same hostile hop, reached at two different depths.
    serve({
      "https://m0.example/x": () => redirect(target),
      [target]: () => ok("SHOULD NEVER BE SERVED"),
    });
    const shallow = (await fetchSource("https://m0.example/x")).diagnostics!;

    const same = new RetrievalRefusedError(
      shallow.reason,
      shallow.url,
      shallow.code,
      shallow.stage,
      4,
      4,
    );

    expect(shallow.hopIndex).toBe(0);
    expect(shallow.chainDepth).toBe(0);
    // Depth 0 and depth 4 collapse into one log line.
    expect(same.dedupKey).toBe(shallow.dedupKey);
    expect(same.hopIndex).toBe(4);
  });


  it("re-attributing a refusal to another URL preserves its chain position", () => {
    const err = new RetrievalRefusedError(
      "Refused: redirect loop detected.",
      "https://n0.example/x",
      "redirect_loop",
      "redirect_admission",
      3,
      3,
    );

    const moved = err.withUrl("https://n1.example/y");

    expect(moved.hopIndex).toBe(3);
    expect(moved.chainDepth).toBe(3);
    expect(moved.diagnostics.hopIndex).toBe(3);
  });

  it("does not overwrite a position already decided deeper in the chain", () => {
    const err = new RetrievalRefusedError(
      "Refused: private host.",
      "http://10.0.0.1/x",
      "private_host",
      "redirect_resolution",
      2,
      2,
    );

    expect(err.withChainPosition(0, 0)).toBe(err);
    // An unpositioned refusal accepts one.
    const fresh = new RetrievalRefusedError("Retrieval failed.", "https://o.example/x");
    const positioned = fresh.withChainPosition(null, 4);
    expect(positioned.hopIndex).toBeNull();
    expect(positioned.chainDepth).toBe(4);
  });
});
