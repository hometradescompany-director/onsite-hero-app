// Steward Research — no-write-after-refusal tests.
//
// The earlier quiescence suite proved a refused target is never *resolved* and
// never *connected to*. This suite proves the stricter byte-level claim: not a
// single request header and not a single body byte is ever handed to the
// network for a refused target — including the case where a hop was already
// partially prepared (URL built, headers assembled, body staged) before the
// refusal was detected.
//
// The instrument is a fetch stub that behaves like a wire: it records the exact
// header pairs and the byte length of any body presented to it, and — like a
// real transport — refuses to write anything once the operation's signal is
// aborted. A test therefore fails both if the adapter writes to a refused
// target, and if it leaves the signal in a state where a prepared write could
// still succeed.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface WireWrite {
  url: string;
  headerNames: string[];
  headerPairs: Array<[string, string]>;
  bodyBytes: number;
  aborted: boolean;
}

interface Wire {
  /** Every write that reached the transport, in order. */
  writes: WireWrite[];
  /** Writes that were NOT resolver lookups. */
  retrievals: WireWrite[];
  /** Signals handed to the transport, so a test can inspect abort state. */
  signals: AbortSignal[];
  /** Writes the transport rejected because the signal was already aborted. */
  blocked: string[];
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

function headerPairsOf(init?: RequestInit): Array<[string, string]> {
  const h = init?.headers;
  if (!h) return [];
  return Array.from(new Headers(h as HeadersInit).entries()).map(
    ([k, v]) => [k.toLowerCase(), v] as [string, string],
  );
}

function bodyBytesOf(init?: RequestInit): number {
  const body = init?.body;
  if (body === undefined || body === null) return 0;
  if (typeof body === "string") return new TextEncoder().encode(body).length;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  return 1; // any other body form still counts as bytes staged
}

/**
 * Serve a scripted chain over an instrumented wire.
 *
 * `dns` decides what the resolver answers per hostname; an empty array is an
 * inconclusive answer (fail-open by design).
 */
function serveWire(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): Wire {
  const wire: Wire = { writes: [], retrievals: [], signals: [], blocked: [] };

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) wire.signals.push(signal);

    // A real transport writes nothing once the operation is cancelled.
    if (signal?.aborted) {
      wire.blocked.push(url);
      return Promise.reject(signal.reason ?? new Error("aborted"));
    }

    const write: WireWrite = {
      url,
      headerPairs: headerPairsOf(init),
      headerNames: headerPairsOf(init).map(([k]) => k),
      bodyBytes: bodyBytesOf(init),
      aborted: false,
    };
    wire.writes.push(write);

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    wire.retrievals.push(write);
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });

  return wire;
}

/**
 * The core assertion: nothing addressed to `target` ever reached the wire —
 * no headers, no body bytes — and the operation's signal is aborted with a
 * refusal, so a hop prepared but not yet issued can no longer be written.
 */
function expectNoBytesWritten(wire: Wire, target: string) {
  const addressed = wire.writes.filter((w) => w.url === target);
  expect(addressed).toEqual([]);
  // Not a single header name, and not one body byte, for the refused target.
  expect(addressed.flatMap((w) => w.headerNames)).toEqual([]);
  expect(addressed.reduce((n, w) => n + w.bodyBytes, 0)).toBe(0);
  // And the operation is cancelled, so a staged write cannot land later.
  const signal = wire.signals.find((s) => s.aborted);
  expect(signal?.aborted).toBe(true);
  expect(isRetrievalRefusal(signal?.reason)).toBe(true);
}

/** Every retrieval the adapter DID make must be a bare GET with no body. */
function expectBodylessGets(wire: Wire) {
  for (const w of wire.retrievals) {
    expect(w.bodyBytes).toBe(0);
    // Only the identifying user-agent is ever presented.
    expect(w.headerNames.sort()).toEqual(["user-agent"]);
  }
}

// ---------------------------------------------- 1. Refusals that need no lookup
describe("no bytes written to name-refusable targets", () => {
  const cases: Array<{ name: string; target: string; match: RegExp }> = [
    { name: "an internal-domain hop", target: "https://vault.internal/keys", match: /refused/i },
    { name: "a .local hop", target: "https://printer.local/status", match: /refused/i },
    { name: "a localhost hop", target: "http://localhost:9000/admin", match: /refused/i },
    { name: "a loopback IP-literal hop", target: "http://127.0.0.1:8080/metrics", match: /refused/i },
    { name: "an RFC1918 IP-literal hop", target: "http://10.0.0.7/internal", match: /refused/i },
    { name: "a link-local hop", target: "http://169.254.169.254/latest/meta-data", match: /refused/i },
    { name: "an https→http downgrade hop", target: "http://mirror.example/plain", match: /downgrade/i },
  ];

  for (const { name, target, match } of cases) {
    it(`writes zero headers and zero body bytes to ${name}`, async () => {
      const wire = serveWire({
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.ok).toBe(false);
      expect(result.refused).toBe(true);
      expect(result.error).toMatch(match);
      expectNoBytesWritten(wire, target);
      expectBodylessGets(wire);
      // The origin is the only thing that ever reached the wire.
      expect(wire.retrievals.map((w) => w.url)).toEqual(["https://a.example/start"]);
    });
  }
});

// ---------------------------------------------- 2. Refusals detected mid-preparation
describe("no bytes written when the refusal lands after the hop is prepared", () => {
  it("writes nothing to a hop whose hostname rebinds private at admission time", async () => {
    // The hop is fully resolvable, absolute, https, and not a loop: everything
    // about it is prepared. Only the hop-time DNS answer refuses it.
    const target = "https://rebind.example/data";
    const wire = serveWire(
      {
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["127.0.0.1"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://a.example/start");

    expect(result.refused).toBe(true);
    expect(result.error).toMatch(/private address/i);
    expectNoBytesWritten(wire, target);
    expectBodylessGets(wire);
  });

  it("writes nothing to a looping hop, even though the URL was already admitted once", async () => {
    const start = "https://a.example/start";
    const wire = serveWire({
      [start]: () => redirect("https://b.example/next"),
      "https://b.example/next": () => redirect(start),
    });

    const result = await fetchSource(start);

    expect(result.refused).toBe(true);
    expect(result.error).toMatch(/loop/i);
    // The loop target was written exactly once — the original admission — and
    // never a second time after the refusal.
    expect(wire.retrievals.filter((w) => w.url === start)).toHaveLength(1);
    expectBodylessGets(wire);
    const signal = wire.signals.find((s) => s.aborted);
    expect(isRetrievalRefusal(signal?.reason)).toBe(true);
  });

  it("writes nothing to the hop past the redirect budget", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 2; i++) {
      routes[`https://h${i}.example/x`] = () => redirect(`https://h${i + 1}.example/x`);
    }
    const wire = serveWire(routes);

    const result = await fetchSource("https://h0.example/x");

    expect(result.refused).toBe(true);
    expect(result.error).toMatch(/more than/i);
    // Exactly the admitted hops were written; the one past the budget was not.
    expect(wire.retrievals).toHaveLength(MAX_REDIRECTS + 1);
    expect(wire.retrievals.map((w) => w.url)).not.toContain(
      `https://h${MAX_REDIRECTS + 1}.example/x`,
    );
    expectBodylessGets(wire);
  });

  it("writes nothing when the Location header is malformed or absent", async () => {
    for (const location of ["", "http://[bad", "::::"]) {
      const wire = serveWire({
        "https://a.example/start": () =>
          new Response("<html>redirecting</html>", {
            status: 302,
            headers: location ? { location } : {},
          }),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.refused).toBe(true);
      expect(wire.retrievals.map((w) => w.url)).toEqual(["https://a.example/start"]);
      expectBodylessGets(wire);
      vi.restoreAllMocks();
    }
  });
});

// ---------------------------------------------- 3. A staged write cannot land later
describe("a prepared request cannot be written after refusal", () => {
  it("rejects a fully staged request (headers + body) issued on the aborted signal", async () => {
    const target = "https://vault.internal/keys";
    const wire = serveWire({
      "https://a.example/start": () => redirect(target),
      [target]: () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource("https://a.example/start");
    expect(result.refused).toBe(true);

    const signal = wire.signals.find((s) => s.aborted);
    expect(signal).toBeDefined();

    // Simulate a hop that had already assembled headers and a body before the
    // refusal was detected, and only reached the transport afterwards.
    const staged = fetch(target, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer secret" },
      body: JSON.stringify({ probe: true }),
      signal: signal!,
    });

    await expect(staged).rejects.toSatisfy((e: unknown) => isRetrievalRefusal(e));
    // The transport blocked it: nothing was recorded as written.
    expect(wire.blocked).toContain(target);
    expect(wire.writes.map((w) => w.url)).not.toContain(target);
    expect(wire.writes.reduce((n, w) => n + w.bodyBytes, 0)).toBe(0);
  });

  it("keeps the abort reason stable so every later staged write fails identically", async () => {
    const target = "http://10.1.2.3/internal";
    const wire = serveWire({
      "https://a.example/start": () => redirect(target),
    });

    await fetchSource("https://a.example/start");
    const signal = wire.signals.find((s) => s.aborted)!;

    for (let i = 0; i < 3; i++) {
      await expect(
        fetch(`${target}?attempt=${i}`, {
          headers: { "x-probe": String(i) },
          body: "x".repeat(64),
          method: "PUT",
          signal,
        }),
      ).rejects.toBe(signal.reason);
    }
    expect(wire.blocked).toHaveLength(3);
    expect(wire.retrievals.map((w) => w.url)).toEqual(["https://a.example/start"]);
  });
});

// ---------------------------------------------- 4. Honest chains still write correctly
describe("admitted hops still write exactly one bare GET each", () => {
  it("writes one bodyless GET per admitted hop and nothing more", async () => {
    const wire = serveWire({
      "https://a.example/start": () => redirect("https://b.example/mid"),
      "https://b.example/mid": () => redirect("https://c.example/final"),
      "https://c.example/final": () => ok(),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(true);
    expect(wire.retrievals.map((w) => w.url)).toEqual([
      "https://a.example/start",
      "https://b.example/mid",
      "https://c.example/final",
    ]);
    expectBodylessGets(wire);
    expect(wire.blocked).toEqual([]);
  });

  it("never presents credential-bearing headers on any hop", async () => {
    const wire = serveWire({
      "https://a.example/start": () => redirect("https://b.example/mid"),
      "https://b.example/mid": () => ok(),
    });

    await fetchSource("https://a.example/start");

    const forbidden = ["authorization", "cookie", "proxy-authorization", "x-api-key"];
    for (const w of wire.retrievals) {
      for (const name of forbidden) expect(w.headerNames).not.toContain(name);
    }
  });
});
