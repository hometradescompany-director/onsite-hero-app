// Steward Research — redirect failure-state tests.
//
// Redirects are the softest edge of the retrieval guard: the origin URL can be
// perfectly admissible while the chain walks somewhere it must never go. Every
// case here asserts a REFUSAL with no fingerprint recorded.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource, resolveRedirectTarget, assertSafeUrl, MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

const redirect = (location: string, status = 302) =>
  new Response(null, { status, headers: { location } });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/** Serves a scripted chain: map of request URL -> Response. */
function serve(routes: Record<string, () => Response>) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", (input: string) => {
    const url = String(input);
    // Resolver traffic is not a retrieval; it never enters the call trail.
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response("no answer", { status: 404 }));
    }
    calls.push(url);
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });
  return calls;
}

// ------------------------------------------------------------- 1. Redirect loops
describe("failure: redirect loops", () => {
  it("refuses a two-hop cycle instead of looping forever", async () => {
    const calls = serve({
      "https://a.example/one": () => redirect("https://a.example/two"),
      "https://a.example/two": () => redirect("https://a.example/one"),
    });
    const result = await fetchSource("https://a.example/one");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/redirect loop/i);
    expect(result.hash).toBeNull();
    expect(result.finalUrl).toBeNull();
    expect(calls.length).toBeLessThanOrEqual(MAX_REDIRECTS + 1);
  });

  it("refuses a self-redirect", async () => {
    serve({ "https://a.example/self": () => redirect("https://a.example/self") });
    const result = await fetchSource("https://a.example/self");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/redirect loop/i);
  });

  it("refuses a chain longer than the hop budget even when every hop is unique", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i < 20; i++) {
      routes[`https://a.example/${i}`] = () => redirect(`https://a.example/${i + 1}`);
    }
    const calls = serve(routes);
    const result = await fetchSource("https://a.example/0");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(new RegExp(`more than ${MAX_REDIRECTS} redirects`, "i"));
    expect(calls.length).toBe(MAX_REDIRECTS + 1);
  });

  it("follows a short, honest chain to completion", async () => {
    serve({
      "https://a.example/start": () => redirect("https://a.example/mid", 301),
      "https://a.example/mid": () => redirect("https://b.example/final", 308),
      "https://b.example/final": () => ok(),
    });
    const result = await fetchSource("https://a.example/start");
    expect(result.ok).toBe(true);
    expect(result.finalUrl).toBe("https://b.example/final");
    expect(result.hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

// ------------------------------------------------------------ 2. Mixed schemes
describe("failure: mixed schemes across a redirect", () => {
  it("refuses an https -> http downgrade", async () => {
    serve({ "https://a.example/doc": () => redirect("http://a.example/doc") });
    const result = await fetchSource("https://a.example/doc");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/downgrade/i);
    expect(result.hash).toBeNull();
  });

  it("refuses a redirect to a non-http scheme", async () => {
    serve({ "https://a.example/doc": () => redirect("file:///etc/passwd") });
    const result = await fetchSource("https://a.example/doc");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/http and https/i);
  });

  it("permits an http -> https upgrade", () => {
    const next = resolveRedirectTarget(new URL("http://a.example/doc"), "https://a.example/doc");
    expect(next.protocol).toBe("https:");
  });

  it("never issues the downgraded request at all", async () => {
    const calls = serve({ "https://a.example/doc": () => redirect("http://a.example/doc") });
    await fetchSource("https://a.example/doc");
    expect(calls).toEqual(["https://a.example/doc"]);
  });
});

// -------------------------------------------------- 3. Redirects to private hosts
describe("failure: redirect to a private or internal host", () => {
  it.each([
    "http://localhost:8080/admin",
    "http://127.0.0.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.1.2.3/internal",
    "http://192.168.0.5/",
    "http://172.16.4.4/",
    "https://vault.internal/secret",
  ])("refuses a redirect to %s and never requests it", async (target) => {
    const calls = serve({ "https://a.example/doc": () => redirect(target) });
    const result = await fetchSource("https://a.example/doc");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/private or internal|downgrade/i);
    expect(result.hash).toBeNull();
    expect(calls).toEqual(["https://a.example/doc"]);
  });

  it("refuses a private host reached only on the second hop", async () => {
    const calls = serve({
      "https://a.example/one": () => redirect("https://b.example/two"),
      "https://b.example/two": () => redirect("https://metadata.internal/creds"),
    });
    const result = await fetchSource("https://a.example/one");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/private or internal/i);
    expect(calls).toEqual(["https://a.example/one", "https://b.example/two"]);
  });
});

// ------------------------------------------------- 4. Malformed redirect responses
describe("failure: malformed redirect responses", () => {
  it("refuses a 302 with no Location header", async () => {
    serve({ "https://a.example/doc": () => new Response(null, { status: 302 }) });
    const result = await fetchSource("https://a.example/doc");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/no Location header/i);
  });

  it("refuses an unparseable Location", async () => {
    serve({ "https://a.example/doc": () => redirect("http://") });
    const result = await fetchSource("https://a.example/doc");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/not a valid URL/i);
  });


  it("resolves a relative Location against the current hop", async () => {
    serve({
      "https://a.example/dir/doc": () => redirect("/other"),
      "https://a.example/other": () => ok(),
    });
    const result = await fetchSource("https://a.example/dir/doc");
    expect(result.ok).toBe(true);
    expect(result.finalUrl).toBe("https://a.example/other");
  });

  it("keeps assertSafeUrl as the single admission rule for hops", () => {
    expect(() => resolveRedirectTarget(new URL("https://a.example/"), "https://127.0.0.1/"))
      .toThrow(/private or internal/i);
    expect(assertSafeUrl("https://data.qld.gov.au/x").hostname).toBe("data.qld.gov.au");
  });
});
