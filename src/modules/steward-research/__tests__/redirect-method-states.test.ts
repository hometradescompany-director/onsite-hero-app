// Steward Research — redirect HTTP-method failure-state tests.
//
// A redirect can change the method a client uses: 303 demands GET, while 307
// and 308 demand the ORIGINAL method be replayed verbatim. That replay rule is
// the dangerous one — if the adapter ever issued a non-idempotent request, a
// hostile chain could aim a write at an internal service.
//
// Evidence retrieval is a read. The constitutional guarantee asserted here is
// twofold:
//   1. Every hop, at every redirect status, is issued as GET with no body.
//   2. No request of ANY method is ever issued to a private/internal target —
//      the refusal happens before the hop is requested.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

const SAFE_METHODS = new Set(["GET", "HEAD"]);

interface Call {
  url: string;
  method: string;
  hasBody: boolean;
}

const redirect = (location: string, status: number) =>
  new Response(null, { status, headers: { location } });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/**
 * Serves a scripted chain while recording the method and body presence of
 * every retrieval request. Resolver traffic is excluded from the trail.
 */
function serveWithMethods(routes: Record<string, () => Response>) {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response("no answer", { status: 404 }));
    }
    calls.push({
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      hasBody: init?.body != null,
    });
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });
  return calls;
}

// --------------------------------------------- 1. Method per redirect status
describe("redirect methods: every status is replayed as GET", () => {
  for (const status of [301, 302, 303, 307, 308]) {
    it(`issues GET on both hops for a ${status} redirect`, async () => {
      const calls = serveWithMethods({
        "https://a.example/start": () => redirect("https://a.example/end", status),
        "https://a.example/end": () => ok(),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.ok).toBe(true);
      expect(calls.map((c) => c.url)).toEqual([
        "https://a.example/start",
        "https://a.example/end",
      ]);
      for (const call of calls) {
        expect(call.method).toBe("GET");
        expect(SAFE_METHODS.has(call.method)).toBe(true);
        expect(call.hasBody).toBe(false);
      }
    });
  }

  it("does not escalate the method across a mixed-status chain", async () => {
    const calls = serveWithMethods({
      "https://a.example/1": () => redirect("https://a.example/2", 303),
      "https://a.example/2": () => redirect("https://a.example/3", 307),
      "https://a.example/3": () => redirect("https://a.example/4", 308),
      "https://a.example/4": () => ok(),
    });

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(4);
    expect(new Set(calls.map((c) => c.method))).toEqual(new Set(["GET"]));
    expect(calls.every((c) => !c.hasBody)).toBe(true);
  });

  it("never issues an unsafe method anywhere in a long chain", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i < MAX_REDIRECTS; i++) {
      routes[`https://a.example/h${i}`] = () =>
        redirect(`https://a.example/h${i + 1}`, 307);
    }
    routes[`https://a.example/h${MAX_REDIRECTS}`] = () => ok();
    const calls = serveWithMethods(routes);

    const result = await fetchSource("https://a.example/h0");

    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(MAX_REDIRECTS + 1);
    expect(calls.filter((c) => !SAFE_METHODS.has(c.method))).toEqual([]);
  });
});

// ------------------------------------- 2. No method is issued to private hosts
describe("redirect methods: private targets are never requested", () => {
  const privateTargets = [
    "http://localhost:8080/admin",
    "http://127.0.0.1/shutdown",
    "http://10.0.0.5/internal",
    "http://192.168.1.1/config",
    "http://169.254.169.254/latest/meta-data/",
    "http://172.16.0.9/secrets",
    "https://vault.internal/keys",
  ];

  for (const status of [302, 303, 307, 308]) {
    for (const target of privateTargets) {
      it(`refuses a ${status} to ${target} without issuing any request`, async () => {
        const calls = serveWithMethods({
          "https://a.example/start": () => redirect(target, status),
          [target]: () => ok("SHOULD NEVER BE SERVED"),
        });

        const result = await fetchSource("https://a.example/start");

        expect(result.ok).toBe(false);
        expect(result.error).toMatch(/refused/i);
        expect(result.hash).toBeNull();
        // The private target was never contacted, by any method.
        expect(calls.map((c) => c.url)).toEqual(["https://a.example/start"]);
        expect(calls.every((c) => c.method === "GET")).toBe(true);

        const refused = result.hops.filter((h) => h.outcome === "refused");
        expect(refused).toHaveLength(1);
        expect(refused[0]?.status).toBe(status);
        expect(refused[0]?.reason).toMatch(/refused/i);
      });
    }
  }

  it("refuses a 307 replay to a private host mid-chain, after honest hops", async () => {
    const calls = serveWithMethods({
      "https://a.example/1": () => redirect("https://a.example/2", 302),
      "https://a.example/2": () => redirect("http://10.1.2.3/internal", 307),
      "http://10.1.2.3/internal": () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(false);
    expect(calls.map((c) => c.url)).toEqual([
      "https://a.example/1",
      "https://a.example/2",
    ]);
    expect(result.hops.map((h) => h.outcome)).toEqual(["followed", "refused"]);
    expect(result.hops[1]?.status).toBe(307);
  });

  it("refuses a 308 that downgrades to plaintext, issuing nothing to the target", async () => {
    const calls = serveWithMethods({
      "https://a.example/start": () => redirect("http://a.example/plain", 308),
      "http://a.example/plain": () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/downgrade/i);
    expect(calls.map((c) => c.url)).toEqual(["https://a.example/start"]);
  });

  it("refuses a 303 to a host that rebinds private, before the hop is issued", async () => {
    const calls: Call[] = [];
    vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("https://dns.google/resolve")) {
        const name = new URL(url).searchParams.get("name");
        const answer =
          name === "rebind.example"
            ? { Answer: [{ type: 1, data: "127.0.0.1" }] }
            : {};
        return Promise.resolve(
          new Response(JSON.stringify(answer), { status: 200 }),
        );
      }
      calls.push({
        url,
        method: (init?.method ?? "GET").toUpperCase(),
        hasBody: init?.body != null,
      });
      if (url === "https://a.example/start") {
        return Promise.resolve(redirect("https://rebind.example/target", 303));
      }
      return Promise.resolve(ok("SHOULD NEVER BE SERVED"));
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/private address/i);
    expect(calls.map((c) => c.url)).toEqual(["https://a.example/start"]);
  });
});
