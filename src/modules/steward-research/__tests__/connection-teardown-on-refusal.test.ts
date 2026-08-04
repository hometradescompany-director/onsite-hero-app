// Steward Research — upstream connection teardown on refusal, across chains.
//
// Aborting the operation and cancelling a stream are two facts about *our*
// side. This suite asserts the third and most consequential one: the upstream
// connection itself is closed the moment a refusal is decided, at every hop of
// a redirect chain, and no connection is opened afterwards.
//
// The instrument models a connection pool. Every hop the transport serves opens
// a numbered connection that stays open until its response body is cancelled or
// fully drained. A refusal is correct only if, by the time `fetchSource`
// resolves, the pool has zero open connections — including the connection for
// the hop that produced the refusing redirect, which the adapter is holding an
// unread response for — and the pool never grows again.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface Connection {
  id: number;
  url: string;
  open: boolean;
  /** How the connection ended: cancelled by us, drained normally, or still open. */
  closedBy: "cancel" | "drain" | null;
  cancelReason: unknown;
}

interface Pool {
  connections: Connection[];
  open: () => Connection[];
  forUrl: (url: string) => Connection[];
  signals: AbortSignal[];
  /** URLs the transport refused to open a connection for (signal aborted). */
  blocked: string[];
  events: string[];
}

/**
 * A response whose body holds a connection open until cancelled or drained.
 */
function connectedResponse(url: string, body: string, init: ResponseInit, pool: Pool): Response {
  const conn: Connection = {
    id: pool.connections.length,
    url,
    open: true,
    closedBy: null,
    cancelReason: undefined,
  };
  pool.connections.push(conn);
  pool.events.push(`open:${url}`);

  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.enqueue(new TextEncoder().encode(body));
      controller.close();
      conn.open = false;
      conn.closedBy = "drain";
      pool.events.push(`drain:${url}`);
    },
    cancel(reason) {
      conn.open = false;
      conn.closedBy = "cancel";
      conn.cancelReason = reason;
      pool.events.push(`close:${url}`);
    },
  });

  return new Response(stream, init);
}

type Route = (url: string, pool: Pool) => Response;

const redirectTo =
  (location: string, status = 302): Route =>
  (url, pool) =>
    connectedResponse(url, "<html>redirecting</html>", {
      status,
      headers: { location, "content-type": "text/html" },
    }, pool);

const okPage =
  (body = "<html><title>Report</title></html>"): Route =>
  (url, pool) =>
    connectedResponse(url, body, { status: 200, headers: { "content-type": "text/html" } }, pool);

function servePool(routes: Record<string, Route>, dns: (name: string) => string[] = () => []): Pool {
  const pool: Pool = {
    connections: [],
    open: () => pool.connections.filter((c) => c.open),
    forUrl: (url: string) => pool.connections.filter((c) => c.url === url),
    signals: [],
    blocked: [],
    events: [],
  };
  const watched = new Set<AbortSignal>();

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) {
      pool.signals.push(signal);
      if (!watched.has(signal)) {
        watched.add(signal);
        signal.addEventListener("abort", () => pool.events.push("abort"), { once: true });
      }
    }

    // A cancelled operation opens no connection at all.
    if (signal?.aborted) {
      pool.blocked.push(url);
      pool.events.push(`blocked:${url}`);
      return Promise.reject(signal.reason ?? new Error("aborted"));
    }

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
    return Promise.resolve(route(url, pool));
  });

  return pool;
}

function chainRoutes(hops: string[], last: Route): Record<string, Route> {
  const routes: Record<string, Route> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? redirectTo(next) : last;
  });
  return routes;
}

/** Every connection is closed, the operation is aborted with a refusal. */
function expectPoolDrained(pool: Pool) {
  expect(pool.open()).toEqual([]);
  for (const c of pool.connections) expect(c.closedBy).not.toBeNull();
  const signal = pool.signals.find((s) => s.aborted);
  expect(signal?.aborted).toBe(true);
  expect(isRetrievalRefusal(signal?.reason)).toBe(true);
  return signal!;
}

/** No connection was ever opened for any of `targets`. */
function expectNeverConnected(pool: Pool, targets: string[]) {
  for (const target of targets) expect(pool.forUrl(target)).toEqual([]);
}

// ---------------------------------- 1. Immediate teardown at every chain depth
describe("the upstream connection is closed immediately on refusal", () => {
  for (const depth of [1, 2, 3, 4]) {
    it(`closes all ${depth} open connections when hop ${depth + 1} is refused`, async () => {
      const admitted = Array.from({ length: depth }, (_, i) => `https://c${i}.example/x`);
      const refused = "https://vault.internal/keys";
      const beyond = "https://c99.example/never";
      const pool = servePool({
        ...chainRoutes(admitted, redirectTo(refused)),
        [refused]: redirectTo(beyond),
        [beyond]: okPage("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource(admitted[0]!);

      expect(result.refused).toBe(true);
      // One connection per admitted hop, and every one of them is closed.
      expect(pool.connections.map((c) => c.url)).toEqual(admitted);
      expectPoolDrained(pool);
      // The refusing hop's connection was closed by explicit cancellation, not
      // by being read to completion.
      expect(pool.connections[depth - 1]!.closedBy).toBe("cancel");
      expectNeverConnected(pool, [refused, beyond]);
    });
  }

  it("closes the connection before the refusal is returned to the caller", async () => {
    const refused = "http://10.0.0.7/internal";
    const pool = servePool({
      "https://d0.example/x": redirectTo("https://d1.example/x"),
      "https://d1.example/x": redirectTo(refused),
      [refused]: okPage("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource("https://d0.example/x");

    // Nothing is pending: teardown completed within the operation, not later.
    expect(result.refused).toBe(true);
    expect(pool.open()).toEqual([]);
    const abortAt = pool.events.indexOf("abort");
    const lastClose = pool.events.lastIndexOf("close:https://d1.example/x");
    expect(lastClose).toBeGreaterThanOrEqual(0);
    // The close and the abort both happen inside the operation, and no
    // connection event follows the abort.
    expect(pool.events.slice(abortAt + 1).filter((e) => e.startsWith("open:"))).toEqual([]);
  });

  it("closes connections when the refusal comes from a hop-time private rebind", async () => {
    const rebind = "https://rebind.example/data";
    const pool = servePool(
      {
        "https://e0.example/x": redirectTo("https://e1.example/x"),
        "https://e1.example/x": redirectTo(rebind),
        [rebind]: okPage("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["10.0.0.9"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://e0.example/x");

    expect(result.refused).toBe(true);
    expect(result.error).toMatch(/private address/i);
    expectPoolDrained(pool);
    expectNeverConnected(pool, [rebind]);
  });

  it("closes every connection opened along a chain that exceeds the redirect budget", async () => {
    const routes: Record<string, Route> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 3; i++) {
      routes[`https://f${i}.example/x`] = redirectTo(`https://f${i + 1}.example/x`);
    }
    const pool = servePool(routes);

    const result = await fetchSource("https://f0.example/x");

    expect(result.refused).toBe(true);
    expect(pool.connections).toHaveLength(MAX_REDIRECTS + 1);
    expectPoolDrained(pool);
    expectNeverConnected(pool, [`https://f${MAX_REDIRECTS + 1}.example/x`]);
  });

  it("closes the connection on a redirect loop without reopening the looped hop", async () => {
    const start = "https://g0.example/x";
    const pool = servePool({
      [start]: redirectTo("https://g1.example/x"),
      "https://g1.example/x": redirectTo(start),
    });

    const result = await fetchSource(start);

    expect(result.refused).toBe(true);
    expect(result.error).toMatch(/loop/i);
    expectPoolDrained(pool);
    // The looped hop was connected exactly once — the original admission.
    expect(pool.forUrl(start)).toHaveLength(1);
  });
});

// ---------------------------------- 2. No further writes after teardown
describe("no connection is opened after the refusal tears the chain down", () => {
  async function refuse(target: string) {
    const pool = servePool({
      "https://h0.example/x": redirectTo("https://h1.example/x"),
      "https://h1.example/x": redirectTo(target),
      [target]: okPage("SHOULD NEVER BE SERVED"),
    });
    const result = await fetchSource("https://h0.example/x");
    expect(result.refused).toBe(true);
    return { pool, signal: expectPoolDrained(pool) };
  }

  it("rejects a follow-up write on the refused hop without opening a connection", async () => {
    const target = "https://vault.internal/keys";
    const { pool, signal } = await refuse(target);
    const before = pool.connections.length;

    await expect(
      fetch(target, {
        method: "POST",
        headers: { authorization: "Bearer secret" },
        body: "x".repeat(256),
        signal,
      }),
    ).rejects.toBe(signal.reason);

    expect(pool.connections).toHaveLength(before);
    expect(pool.open()).toEqual([]);
    expect(pool.blocked).toEqual([target]);
  });

  it("rejects writes on every remaining hop of the chain, opening none", async () => {
    const target = "http://127.0.0.1:8080/metrics";
    const { pool, signal } = await refuse(target);
    const remaining = [target, "https://h2.example/x", "https://h3.example/x"];

    for (const url of remaining) {
      await expect(fetch(url, { method: "PUT", body: "chunk", signal })).rejects.toBe(
        signal.reason,
      );
    }

    expect(pool.blocked).toEqual(remaining);
    expect(pool.connections.map((c) => c.url)).toEqual([
      "https://h0.example/x",
      "https://h1.example/x",
    ]);
    expect(pool.open()).toEqual([]);
  });

  it("stays torn down over time — a late write still opens nothing", async () => {
    const target = "http://169.254.169.254/latest/meta-data";
    const { pool, signal } = await refuse(target);
    const snapshot = pool.connections.map((c) => ({ ...c }));

    await new Promise((resolve) => setTimeout(resolve, 15));
    await expect(fetch(target, { signal })).rejects.toBe(signal.reason);

    // The pool is byte-for-byte the same as at refusal time.
    expect(pool.connections.map((c) => ({ ...c }))).toEqual(snapshot);
    expect(pool.open()).toEqual([]);
  });

  it("opens no connection for concurrent post-refusal writes", async () => {
    const target = "https://printer.local/status";
    const { pool, signal } = await refuse(target);
    const before = pool.connections.length;

    const results = await Promise.allSettled(
      [0, 1, 2, 3, 4].map((i) => fetch(`${target}?n=${i}`, { method: "POST", body: "b", signal })),
    );

    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(pool.connections).toHaveLength(before);
    expect(pool.blocked).toHaveLength(5);
    expect(pool.open()).toEqual([]);
  });
});

// ---------------------------------- 3. Honest chains close cleanly too
describe("an admitted chain leaves no connection open either", () => {
  it("drains the final hop and cancels every intermediate redirect connection", async () => {
    const hops = ["https://i0.example/x", "https://i1.example/x", "https://i2.example/x"];
    const pool = servePool(chainRoutes(hops, okPage()));

    const result = await fetchSource(hops[0]!);

    expect(result.ok).toBe(true);
    expect(pool.connections.map((c) => c.url)).toEqual(hops);
    expect(pool.open()).toEqual([]);
    // Intermediate redirect bodies are cancelled, not read; only the final
    // document is drained.
    expect(pool.connections.map((c) => c.closedBy)).toEqual(["cancel", "cancel", "drain"]);
    expect(pool.signals.some((s) => s.aborted)).toBe(false);
    expect(pool.blocked).toEqual([]);
  });
});
