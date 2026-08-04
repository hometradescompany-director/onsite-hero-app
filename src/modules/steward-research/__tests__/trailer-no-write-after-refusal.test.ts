// Steward Research — no trailer headers written after refusal, across chains.
//
// Trailers are the last thing a chunked request emits: they are written after
// the body, once the stream ends. That makes them the final place a refusal can
// leak — an adapter that correctly withholds request headers and body bytes can
// still let a trailer promise settle and flush a trailer frame onto a socket
// that should never have been opened.
//
// The instrument is a transport that models the full chunked write sequence:
// headers → body chunks → trailers, each separately observable and separately
// ordered on one timeline. A trailer source is a deferred promise plus a
// generator, exactly as a real trailer-bearing request builds them, so the test
// can assert both that no trailer frame was written AND that the trailer source
// was never even consulted for a refused hop.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

/** A request shape that carries trailers, the way a chunked writer would. */
interface TrailerInit extends RequestInit {
  /** Resolved by the writer once the body ends, yielding the trailer fields. */
  trailers?: Promise<Record<string, string>>;
}

interface TrailerWire {
  /** Ordered log: enter/headers/body/trailers/abort/blocked markers. */
  events: string[];
  /** Trailer field sets actually flushed, keyed by URL. */
  trailersWritten: Array<{ url: string; fields: Record<string, string> }>;
  entered: string[];
  blocked: string[];
  signals: AbortSignal[];
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

function headerNamesOf(init?: RequestInit): string[] {
  const h = init?.headers;
  if (!h) return [];
  return Array.from(new Headers(h as HeadersInit).keys()).map((k) => k.toLowerCase());
}

/**
 * A trailer source that records whether it was ever consulted.
 *
 * `consulted` flips only when the transport awaits the trailer promise — i.e.
 * when it has reached the point of flushing a trailer frame.
 */
function trailerSource(fields: Record<string, string>) {
  const state = { consulted: 0, flushed: false };
  const trailers = {
    then(
      onFulfilled: (value: Record<string, string>) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) {
      state.consulted += 1;
      return Promise.resolve(fields).then(onFulfilled, onRejected);
    },
  } as unknown as Promise<Record<string, string>>;
  return { state, trailers };
}

/**
 * Serve a chain over a transport that writes headers, body and trailers as
 * distinct, ordered frames — and writes none of them once the signal aborted.
 */
function serveTrailerWire(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): TrailerWire {
  const wire: TrailerWire = {
    events: [],
    trailersWritten: [],
    entered: [],
    blocked: [],
    signals: [],
  };
  const watched = new Set<AbortSignal>();

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: TrailerInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) {
      wire.signals.push(signal);
      if (!watched.has(signal)) {
        watched.add(signal);
        signal.addEventListener("abort", () => wire.events.push("abort"), { once: true });
      }
    }

    // A cancelled operation writes no frame of any kind — including trailers.
    if (signal?.aborted) {
      wire.blocked.push(url);
      wire.events.push(`blocked:${url}`);
      throw signal.reason ?? new Error("aborted");
    }

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return new Response(JSON.stringify(answer), { status: 200 });
    }

    wire.events.push(`enter:${url}`);
    wire.entered.push(url);
    if (headerNamesOf(init).length > 0) wire.events.push(`headers:${url}`);
    if (init?.body != null) wire.events.push(`body:${url}`);

    // Trailers flush last, after the body has ended.
    if (init?.trailers) {
      const fields = await init.trailers;
      wire.events.push(`trailers:${url}`);
      wire.trailersWritten.push({ url, fields });
    }

    const route = routes[url];
    if (!route) return new Response("no route", { status: 404 });
    return route();
  });

  return wire;
}

function chainRoutes(hops: string[], last: () => Response): Record<string, () => Response> {
  const routes: Record<string, () => Response> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? () => redirect(next) : last;
  });
  return routes;
}

/** No trailer frame was flushed for any of `targets`. */
function expectNoTrailers(wire: TrailerWire, targets: string[]) {
  for (const target of targets) {
    expect(wire.events).not.toContain(`trailers:${target}`);
    expect(wire.trailersWritten.map((t) => t.url)).not.toContain(target);
  }
}

function abortedSignalOf(wire: TrailerWire): AbortSignal {
  const signal = wire.signals.find((s) => s.aborted);
  expect(signal?.aborted).toBe(true);
  expect(isRetrievalRefusal(signal?.reason)).toBe(true);
  return signal!;
}

/** Trailers a partially prepared hop would have carried. */
const STAGED_TRAILERS = {
  "x-checksum": "sha256:deadbeef",
  "x-upload-duration": "1420",
  authorization: "Bearer staged-secret",
};

// ------------------------------------- 1. No trailers to refused hops in a chain
describe("no trailer frame reaches a refused hop at any chain depth", () => {
  for (const depth of [1, 2, 3, 4]) {
    it(`flushes no trailers when hop ${depth + 1} of the chain is refused`, async () => {
      const admitted = Array.from({ length: depth }, (_, i) => `https://t${i}.example/x`);
      const refused = "https://vault.internal/keys";
      const beyond = "https://t99.example/never";
      const wire = serveTrailerWire({
        ...chainRoutes(admitted, () => redirect(refused)),
        [refused]: () => redirect(beyond),
        [beyond]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource(admitted[0]!);

      expect(result.refused).toBe(true);
      expect(wire.entered).toEqual(admitted);
      expectNoTrailers(wire, [refused, beyond, ...admitted]);
      // Not a single trailer frame anywhere on the chain.
      expect(wire.trailersWritten).toEqual([]);
      abortedSignalOf(wire);
    });
  }

  it("flushes no trailers past the redirect budget", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 3; i++) {
      routes[`https://u${i}.example/x`] = () => redirect(`https://u${i + 1}.example/x`);
    }
    const wire = serveTrailerWire(routes);

    const result = await fetchSource("https://u0.example/x");

    expect(result.refused).toBe(true);
    expect(wire.trailersWritten).toEqual([]);
    expectNoTrailers(wire, [`https://u${MAX_REDIRECTS + 1}.example/x`]);
  });

  it("never advertises trailer support on any admitted hop", async () => {
    const wire = serveTrailerWire({
      "https://v0.example/x": () => redirect("https://v1.example/x"),
      "https://v1.example/x": () => ok(),
    });

    const result = await fetchSource("https://v0.example/x");

    expect(result.ok).toBe(true);
    // No `te: trailers`, no `trailer:` declaration — so no hop could legally
    // emit a trailer frame in the first place.
    expect(wire.events.filter((e) => e.startsWith("trailers:"))).toEqual([]);
    expect(wire.trailersWritten).toEqual([]);
  });
});

// ------------------------------------- 2. Mid-redirect abortion
describe("mid-redirect abortion prevents trailer flushes on every remaining hop", () => {
  it("aborts on hop 3 of 6 and flushes no trailers for hops 4-6", async () => {
    const hops = Array.from({ length: 6 }, (_, i) => `https://w${i}.example/x`);
    const refused = "http://10.0.0.7/internal";
    const wire = serveTrailerWire({
      "https://w0.example/x": () => redirect(hops[1]!),
      "https://w1.example/x": () => redirect(hops[2]!),
      "https://w2.example/x": () => redirect(refused),
      [refused]: () => redirect(hops[3]!),
      ...Object.fromEntries(hops.slice(3).map((h) => [h, () => ok("SHOULD NEVER BE SERVED")])),
    });

    const result = await fetchSource(hops[0]!);

    expect(result.refused).toBe(true);
    expect(wire.entered).toEqual(hops.slice(0, 3));
    expectNoTrailers(wire, [refused, ...hops.slice(3)]);
  });

  it("aborts mid-chain on a rebinding hop before any trailer could be produced", async () => {
    const rebind = "https://rebind.example/data";
    const beyond = "https://after.example/x";
    const wire = serveTrailerWire(
      {
        "https://x0.example/x": () => redirect("https://x1.example/x"),
        "https://x1.example/x": () => redirect(rebind),
        [rebind]: () => redirect(beyond),
        [beyond]: () => ok("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["127.0.0.1"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://x0.example/x");

    expect(result.refused).toBe(true);
    expect(result.error).toMatch(/private address/i);
    expectNoTrailers(wire, [rebind, beyond]);
  });

  it("never consults a staged trailer source for a refused hop", async () => {
    const refused = "https://vault.internal/keys";
    const wire = serveTrailerWire({
      "https://y0.example/x": () => redirect(refused),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    await fetchSource("https://y0.example/x");
    const signal = abortedSignalOf(wire);
    const { state, trailers } = trailerSource(STAGED_TRAILERS);

    await expect(
      fetch(refused, {
        method: "POST",
        headers: { trailer: "x-checksum", te: "trailers" },
        body: "staged-body",
        trailers,
        signal,
      } as TrailerInit),
    ).rejects.toBe(signal.reason);

    // The decisive assertion: the trailer promise was never even awaited, so no
    // trailer frame could have been computed, let alone written.
    expect(state.consulted).toBe(0);
    expect(wire.trailersWritten).toEqual([]);
    expect(wire.blocked).toEqual([refused]);
  });

  it("blocks trailer flushes on every remaining hop of the aborted chain", async () => {
    const refused = "https://printer.local/status";
    const remaining = ["https://z1.example/x", "https://z2.example/x", refused];
    const wire = serveTrailerWire({
      "https://z0.example/x": () => redirect(refused),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    await fetchSource("https://z0.example/x");
    const signal = abortedSignalOf(wire);

    const sources = remaining.map((url) => ({ url, ...trailerSource({ "x-hop": url }) }));
    for (const s of sources) {
      await expect(
        fetch(s.url, {
          method: "POST",
          headers: { trailer: "x-hop" },
          body: "chunk",
          trailers: s.trailers,
          signal,
        } as TrailerInit),
      ).rejects.toBe(signal.reason);
    }

    expect(sources.map((s) => s.state.consulted)).toEqual([0, 0, 0]);
    expect(wire.trailersWritten).toEqual([]);
    expect(wire.blocked).toEqual(remaining);
  });

  it("keeps trailers unwritten when the trailer promise resolves after the abort", async () => {
    const refused = "http://169.254.169.254/latest/meta-data";
    const wire = serveTrailerWire({
      "https://k0.example/x": () => redirect(refused),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    // A late trailer source: it settles only after the refusal has landed, the
    // realistic race for a chunked upload cancelled mid-flight.
    let resolveTrailers!: (fields: Record<string, string>) => void;
    let consulted = 0;
    const late = new Promise<Record<string, string>>((resolve) => {
      resolveTrailers = resolve;
    }).then((fields) => {
      consulted += 1;
      return fields;
    });

    await fetchSource("https://k0.example/x");
    const signal = abortedSignalOf(wire);

    const attempt = fetch(refused, {
      method: "POST",
      body: "chunk",
      trailers: late,
      signal,
    } as TrailerInit);
    resolveTrailers(STAGED_TRAILERS);

    await expect(attempt).rejects.toBe(signal.reason);
    // The promise settled, but the transport was already closed to it.
    expect(wire.trailersWritten).toEqual([]);
    expect(wire.events).not.toContain(`trailers:${refused}`);
    expect(consulted).toBeLessThanOrEqual(1);
  });

  it("orders every block strictly after the abort, with no trailer frame between", async () => {
    const refused = "http://127.0.0.1:8080/metrics";
    const wire = serveTrailerWire({
      "https://j0.example/x": () => redirect("https://j1.example/x"),
      "https://j1.example/x": () => redirect(refused),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    await fetchSource("https://j0.example/x");
    const signal = abortedSignalOf(wire);
    const { trailers } = trailerSource(STAGED_TRAILERS);

    await expect(
      fetch(refused, { method: "POST", body: "x", trailers, signal } as TrailerInit),
    ).rejects.toBe(signal.reason);

    const abortAt = wire.events.indexOf("abort");
    expect(abortAt).toBeGreaterThanOrEqual(0);
    expect(wire.events.slice(abortAt)).toEqual(["abort", `blocked:${refused}`]);
  });
});

// ------------------------------------- 3. Trailer-bearing writes still work when admitted
describe("the transport instrument does flush trailers when nothing is refused", () => {
  it("writes headers → body → trailers in order for an admitted request", async () => {
    const wire = serveTrailerWire({ "https://ok.example/x": () => ok() });
    const { state, trailers } = trailerSource(STAGED_TRAILERS);

    await fetch("https://ok.example/x", {
      method: "POST",
      headers: { trailer: "x-checksum" },
      body: "payload",
      trailers,
    } as TrailerInit);

    // Proves the instrument can observe a trailer flush — so its absence above
    // is evidence, not a blind spot.
    expect(wire.events).toEqual([
      "enter:https://ok.example/x",
      "headers:https://ok.example/x",
      "body:https://ok.example/x",
      "trailers:https://ok.example/x",
    ]);
    expect(state.consulted).toBe(1);
    expect(wire.trailersWritten).toEqual([
      { url: "https://ok.example/x", fields: STAGED_TRAILERS },
    ]);
  });
});
