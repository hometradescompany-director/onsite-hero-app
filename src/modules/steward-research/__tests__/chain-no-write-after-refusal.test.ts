// Steward Research — no headers or body bytes written after refusal, across
// multi-hop redirect chains.
//
// Earlier suites proved the single-hop claim: a refused target never receives
// headers or bytes. A chain is stricter in two ways. First, the refusal can
// land at any depth — hop 3 of 5 — and every hop *beyond* the refusal, not just
// the refused one, must stay unwritten. Second, the chain is aborted mid-flight
// rather than at admission: hops already admitted and written must remain
// exactly as they were, while the operation's signal must be permanently
// cancelled so no further hop can ever be issued.
//
// The instrument is a wire that records, per hop, the exact header pairs and
// body byte count presented to it, refuses to write once the signal is aborted,
// and counts every write attempt it blocks.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface HopWrite {
  url: string;
  headerNames: string[];
  bodyBytes: number;
  /** Ordinal of this write across the whole chain, resolver lookups included. */
  seq: number;
}

interface ChainWire {
  writes: HopWrite[];
  retrievals: HopWrite[];
  signals: AbortSignal[];
  blocked: string[];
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

function bodyBytesOf(init?: RequestInit): number {
  const body = init?.body;
  if (body === undefined || body === null) return 0;
  if (typeof body === "string") return new TextEncoder().encode(body).length;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  return 1;
}

function serveChain(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): ChainWire {
  const wire: ChainWire = { writes: [], retrievals: [], signals: [], blocked: [] };
  let seq = 0;

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) wire.signals.push(signal);

    if (signal?.aborted) {
      wire.blocked.push(url);
      return Promise.reject(signal.reason ?? new Error("aborted"));
    }

    const write: HopWrite = {
      url,
      headerNames: headerNamesOf(init),
      bodyBytes: bodyBytesOf(init),
      seq: seq++,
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

/** Build a chain a.example → h1 → … → hN, then a final hop of the caller's choosing. */
function chainRoutes(hops: string[], last: () => Response): Record<string, () => Response> {
  const routes: Record<string, () => Response> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? () => redirect(next) : last;
  });
  return routes;
}

/** No headers and no bytes reached any of `targets`. */
function expectUnwritten(wire: ChainWire, targets: string[]) {
  for (const target of targets) {
    const addressed = wire.writes.filter((w) => w.url === target);
    expect(addressed).toEqual([]);
    expect(addressed.flatMap((w) => w.headerNames)).toEqual([]);
    expect(addressed.reduce((n, w) => n + w.bodyBytes, 0)).toBe(0);
  }
}

/** Every hop that WAS written was a bare, bodyless GET. */
function expectBodylessGets(wire: ChainWire) {
  for (const w of wire.retrievals) {
    expect(w.bodyBytes).toBe(0);
    expect(w.headerNames.sort()).toEqual(["user-agent"]);
  }
}

/** The operation is cancelled with a refusal, so nothing more can be written. */
function abortedSignalOf(wire: ChainWire): AbortSignal {
  const signal = wire.signals.find((s) => s.aborted);
  expect(signal?.aborted).toBe(true);
  expect(isRetrievalRefusal(signal?.reason)).toBe(true);
  return signal!;
}

// ------------------------------------------- 1. Refusal at every depth in a chain
describe("a refusal at any hop depth stops all further writes", () => {
  const depths = [1, 2, 3, 4];

  for (const depth of depths) {
    it(`writes exactly ${depth} hops when hop ${depth + 1} is refused`, async () => {
      const admitted = Array.from({ length: depth }, (_, i) => `https://h${i}.example/x`);
      const refused = "https://vault.internal/keys";
      const beyond = "https://h99.example/never";
      const wire = serveChain({
        ...chainRoutes(admitted, () => redirect(refused)),
        [refused]: () => redirect(beyond),
        [beyond]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource(admitted[0]!);

      expect(result.refused).toBe(true);
      // Every admitted hop was written, in order, once each.
      expect(wire.retrievals.map((w) => w.url)).toEqual(admitted);
      // Neither the refused hop nor anything past it was written.
      expectUnwritten(wire, [refused, beyond]);
      expectBodylessGets(wire);
      abortedSignalOf(wire);
    });
  }

  it("writes zero bytes in total across a long chain that ends in a refusal", async () => {
    const admitted = Array.from({ length: 5 }, (_, i) => `https://s${i}.example/x`);
    const refused = "http://169.254.169.254/latest/meta-data";
    const wire = serveChain({
      ...chainRoutes(admitted, () => redirect(refused)),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource(admitted[0]!);

    expect(result.refused).toBe(true);
    // Not a single body byte on the whole chain — the adapter only ever GETs.
    expect(wire.writes.reduce((n, w) => n + w.bodyBytes, 0)).toBe(0);
    // And only the user-agent header, on every hop that was written.
    expect([...new Set(wire.retrievals.flatMap((w) => w.headerNames))]).toEqual(["user-agent"]);
    expectUnwritten(wire, [refused]);
  });

  it("stops at the budget hop and writes nothing to any hop beyond it", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 4; i++) {
      routes[`https://b${i}.example/x`] = () => redirect(`https://b${i + 1}.example/x`);
    }
    const wire = serveChain(routes);

    const result = await fetchSource("https://b0.example/x");

    expect(result.refused).toBe(true);
    expect(wire.retrievals).toHaveLength(MAX_REDIRECTS + 1);
    const beyond = Array.from(
      { length: 4 },
      (_, i) => `https://b${MAX_REDIRECTS + 1 + i}.example/x`,
    );
    expectUnwritten(wire, beyond);
    expectBodylessGets(wire);
  });
});

// ------------------------------------------- 2. Mid-redirect abortion
describe("mid-redirect abortion freezes the chain where it stood", () => {
  it("aborts on hop 3 of 6 and leaves hops 4-6 completely unwritten", async () => {
    const hops = Array.from({ length: 6 }, (_, i) => `https://m${i}.example/x`);
    const refused = "http://10.0.0.7/internal";
    // m0 → m1 → m2 → refused; m3..m5 exist but must never be reached.
    const wire = serveChain({
      "https://m0.example/x": () => redirect(hops[1]!),
      "https://m1.example/x": () => redirect(hops[2]!),
      "https://m2.example/x": () => redirect(refused),
      "https://m3.example/x": () => ok("SHOULD NEVER BE SERVED"),
      "https://m4.example/x": () => ok("SHOULD NEVER BE SERVED"),
      "https://m5.example/x": () => ok("SHOULD NEVER BE SERVED"),
      [refused]: () => redirect(hops[3]!),
    });

    const result = await fetchSource(hops[0]!);

    expect(result.refused).toBe(true);
    expect(wire.retrievals.map((w) => w.url)).toEqual(hops.slice(0, 3));
    expectUnwritten(wire, [refused, ...hops.slice(3)]);
    expectBodylessGets(wire);
  });

  it("aborts mid-chain when a hop rebinds private, writing nothing further", async () => {
    const rebind = "https://rebind.example/data";
    const beyond = "https://after.example/x";
    const wire = serveChain(
      {
        "https://r0.example/x": () => redirect("https://r1.example/x"),
        "https://r1.example/x": () => redirect(rebind),
        [rebind]: () => redirect(beyond),
        [beyond]: () => ok("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["10.0.0.9"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://r0.example/x");

    expect(result.refused).toBe(true);
    expect(result.error).toMatch(/private address/i);
    expectUnwritten(wire, [rebind, beyond]);
    expectBodylessGets(wire);
  });

  it("records the abort strictly after the last admitted hop and before the refused one", async () => {
    const refused = "https://vault.internal/keys";
    const wire = serveChain({
      "https://o0.example/x": () => redirect("https://o1.example/x"),
      "https://o1.example/x": () => redirect(refused),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    await fetchSource("https://o0.example/x");

    const written = wire.retrievals.map((w) => w.url);
    expect(written).toEqual(["https://o0.example/x", "https://o1.example/x"]);
    // The refused hop has no sequence number at all: it never entered the wire.
    expect(wire.writes.some((w) => w.url === refused)).toBe(false);
    abortedSignalOf(wire);
  });

  it("blocks a caller's staged headers+body on every remaining hop of the chain", async () => {
    const refused = "https://printer.local/status";
    const remaining = ["https://n1.example/x", "https://n2.example/x", refused];
    const wire = serveChain({
      "https://n0.example/x": () => redirect(refused),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    await fetchSource("https://n0.example/x");
    const signal = abortedSignalOf(wire);

    for (const url of remaining) {
      await expect(
        fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: "Bearer secret" },
          body: JSON.stringify({ probe: url }),
          signal,
        }),
      ).rejects.toBe(signal.reason);
    }

    expect(wire.blocked).toEqual(remaining);
    // Not one of those staged writes contributed a header or a byte.
    expect(wire.writes.filter((w) => remaining.includes(w.url))).toEqual([]);
    expect(wire.writes.reduce((n, w) => n + w.bodyBytes, 0)).toBe(0);
  });

  it("keeps the chain frozen: a resumed hop cannot be written even much later", async () => {
    const refused = "http://127.0.0.1:8080/metrics";
    const wire = serveChain({
      "https://f0.example/x": () => redirect("https://f1.example/x"),
      "https://f1.example/x": () => redirect(refused),
      [refused]: () => ok("SHOULD NEVER BE SERVED"),
    });

    await fetchSource("https://f0.example/x");
    const signal = abortedSignalOf(wire);
    const writesAtRefusal = wire.writes.length;

    await new Promise((resolve) => setTimeout(resolve, 10));
    await expect(
      fetch(refused, { headers: { "x-late": "1" }, body: "x".repeat(128), method: "PUT", signal }),
    ).rejects.toBe(signal.reason);

    // The wire is byte-for-byte unchanged since the refusal.
    expect(wire.writes).toHaveLength(writesAtRefusal);
    expect(signal.aborted).toBe(true);
  });
});

// ------------------------------------------- 3. Honest chains are unaffected
describe("multi-hop chains without refusal still write every hop correctly", () => {
  it("writes one bare GET per hop, in order, with no body bytes anywhere", async () => {
    const hops = Array.from({ length: MAX_REDIRECTS }, (_, i) => `https://g${i}.example/x`);
    const wire = serveChain(chainRoutes(hops, () => ok()));

    const result = await fetchSource(hops[0]!);

    expect(result.ok).toBe(true);
    expect(wire.retrievals.map((w) => w.url)).toEqual(hops);
    expectBodylessGets(wire);
    expect(wire.blocked).toEqual([]);
    expect(wire.signals.some((s) => s.aborted)).toBe(false);
  });
});
