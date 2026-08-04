// Steward Research — the refusal decision precedes the transport write.
//
// Previous suites proved the *absence* of writes for refused targets. This one
// proves the stronger ordering claim: the abort happens BEFORE the transport is
// ever entered, so no syscall — not the header write that opens a request, not
// the first buffered body byte — can be in flight when the refusal is decided.
//
// Absence alone is weak evidence: an adapter could write, then abort, then have
// the stub discard the record. So the instrument here is a single monotonic
// timeline. Every observable moment appends to it: the transport being entered
// ("enter:<url>"), the transport committing headers ("headers:<url>"), the
// transport committing body bytes ("body:<url>"), and the signal aborting
// ("abort"). A refusal is correct only if "abort" appears before any entry for
// the refused target, and no headers/body marker for it exists at all.
//
// Intermediate allocation is simulated on the caller side: a Headers object and
// a filled ArrayBuffer are constructed *before* the write is attempted, exactly
// as a hop that was partially prepared before the refusal landed. Allocation is
// not a syscall; the test asserts that allocating changes nothing.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface Timeline {
  /** Ordered log of every observable transport/abort moment. */
  events: string[];
  /** URLs the transport was entered for (resolver lookups excluded). */
  entered: string[];
  /** URLs the transport refused to enter because the signal was aborted. */
  blocked: string[];
  signals: AbortSignal[];
  /** Index of the first "abort" marker, or -1. */
  abortAt: () => number;
  /** Index of the first transport entry for `url`, or -1. */
  enterAt: (url: string) => number;
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

function headerCount(init?: RequestInit): number {
  const h = init?.headers;
  if (!h) return 0;
  return Array.from(new Headers(h as HeadersInit).keys()).length;
}

function bodyBytes(init?: RequestInit): number {
  const body = init?.body;
  if (body === undefined || body === null) return 0;
  if (typeof body === "string") return new TextEncoder().encode(body).length;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  return 1;
}

/**
 * A transport that logs the *order* of everything it does, and — like a real
 * socket layer — performs no syscall at all once the operation is cancelled.
 * The abort marker is appended by a listener on the very first signal it sees,
 * so abort and write ordering share one timeline.
 */
function serveTimeline(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): Timeline {
  const events: string[] = [];
  const entered: string[] = [];
  const blocked: string[] = [];
  const signals: AbortSignal[] = [];
  const watched = new Set<AbortSignal>();

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) {
      signals.push(signal);
      if (!watched.has(signal)) {
        watched.add(signal);
        signal.addEventListener("abort", () => events.push("abort"), { once: true });
      }
    }

    // Cancelled operations never enter the transport: no syscall, no marker
    // other than the block itself.
    if (signal?.aborted) {
      blocked.push(url);
      events.push(`blocked:${url}`);
      return Promise.reject(signal.reason ?? new Error("aborted"));
    }

    const isResolver = url.startsWith("https://dns.google/resolve");
    if (isResolver) {
      events.push(`resolve:${new URL(url).searchParams.get("name") ?? ""}`);
      const addresses = dns(new URL(url).searchParams.get("name") ?? "");
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    // Entering the transport, then committing headers, then body bytes — the
    // three moments a real write passes through, each separately observable.
    events.push(`enter:${url}`);
    entered.push(url);
    if (headerCount(init) > 0) events.push(`headers:${url}`);
    if (bodyBytes(init) > 0) events.push(`body:${url}`);

    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });

  return {
    events,
    entered,
    blocked,
    signals,
    abortAt: () => events.indexOf("abort"),
    enterAt: (url: string) => events.indexOf(`enter:${url}`),
  };
}

/** Allocate a fully prepared request the way a hop would, before writing it. */
function allocatePreparedRequest(url: string) {
  const headers = new Headers({
    "content-type": "application/octet-stream",
    authorization: "Bearer staged-secret",
    "x-hop-target": url,
  });
  const buffer = new Uint8Array(4096).fill(0x41);
  return { headers, buffer };
}

/**
 * The ordering assertion: the abort marker exists, the refused target was never
 * entered, and — if a later attempt was blocked — the block came after abort.
 */
function expectAbortPrecedesTransport(t: Timeline, target: string) {
  const abortAt = t.abortAt();
  expect(abortAt).toBeGreaterThanOrEqual(0);
  expect(t.enterAt(target)).toBe(-1);
  expect(t.events).not.toContain(`headers:${target}`);
  expect(t.events).not.toContain(`body:${target}`);
  for (const [i, e] of t.events.entries()) {
    if (e.startsWith("blocked:")) expect(i).toBeGreaterThan(abortAt);
  }
  const signal = t.signals.find((s) => s.aborted);
  expect(isRetrievalRefusal(signal?.reason)).toBe(true);
  return signal!;
}

// -------------------------------------------- 1. Abort precedes the transport
describe("the refusal aborts before the transport is entered", () => {
  const cases: Array<{ name: string; target: string }> = [
    { name: "an internal-domain hop", target: "https://vault.internal/keys" },
    { name: "a localhost hop", target: "http://localhost:9000/admin" },
    { name: "a loopback IP-literal hop", target: "http://127.0.0.1:8080/metrics" },
    { name: "an RFC1918 IP-literal hop", target: "http://10.0.0.7/internal" },
    { name: "a link-local hop", target: "http://169.254.169.254/latest/meta-data" },
    { name: "an https→http downgrade hop", target: "http://mirror.example/plain" },
  ];

  for (const { name, target } of cases) {
    it(`aborts before any transport entry for ${name}`, async () => {
      const t = serveTimeline({
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.refused).toBe(true);
      expectAbortPrecedesTransport(t, target);
      // The abort is the final event of the operation: nothing followed it.
      expect(t.events[t.events.length - 1]).toBe("abort");
    });
  }

  it("aborts after the last admitted hop and before the refused hop, in one timeline", async () => {
    const target = "https://vault.internal/keys";
    const t = serveTimeline({
      "https://p0.example/x": () => redirect("https://p1.example/x"),
      "https://p1.example/x": () => redirect(target),
      [target]: () => ok("SHOULD NEVER BE SERVED"),
    });

    await fetchSource("https://p0.example/x");

    // Resolver lookups are elided: the claim is about transport ordering.
    expect(t.events.filter((e) => !e.startsWith("resolve:"))).toEqual([
      "enter:https://p0.example/x",
      "headers:https://p0.example/x",
      "enter:https://p1.example/x",
      "headers:https://p1.example/x",
      "abort",
    ]);
    expect(t.enterAt("https://p1.example/x")).toBeLessThan(t.abortAt());
  });

  it("aborts before the transport even when the refusal needs a DNS answer first", async () => {
    const target = "https://rebind.example/data";
    const t = serveTimeline(
      {
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["10.0.0.9"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://a.example/start");

    expect(result.refused).toBe(true);
    // The resolver was consulted, the answer refused the hop, and the abort
    // landed — all before the hop itself could be entered.
    expect(t.events.some((e) => e.startsWith("resolve:rebind.example"))).toBe(true);
    const resolveAt = t.events.findIndex((e) => e === "resolve:rebind.example");
    expect(resolveAt).toBeLessThan(t.abortAt());
    expectAbortPrecedesTransport(t, target);
  });

  it("aborts before the hop past the redirect budget is entered", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 2; i++) {
      routes[`https://q${i}.example/x`] = () => redirect(`https://q${i + 1}.example/x`);
    }
    const t = serveTimeline(routes);

    const result = await fetchSource("https://q0.example/x");

    expect(result.refused).toBe(true);
    expectAbortPrecedesTransport(t, `https://q${MAX_REDIRECTS + 1}.example/x`);
    expect(t.entered).toHaveLength(MAX_REDIRECTS + 1);
  });
});

// ---------------------------- 2. Partial allocation does not become a syscall
describe("partially allocated headers and buffers never reach the transport", () => {
  async function refuse(target: string) {
    const t = serveTimeline({
      "https://a.example/start": () => redirect(target),
      [target]: () => ok("SHOULD NEVER BE SERVED"),
    });
    const result = await fetchSource("https://a.example/start");
    expect(result.refused).toBe(true);
    return { t, signal: expectAbortPrecedesTransport(t, target) };
  }

  it("blocks a request whose headers and 4KiB buffer were allocated before the write", async () => {
    const target = "https://vault.internal/keys";
    const { t, signal } = await refuse(target);
    const { headers, buffer } = allocatePreparedRequest(target);

    // Allocation succeeded — the objects exist and are populated.
    expect(headers.get("authorization")).toBe("Bearer staged-secret");
    expect(buffer.byteLength).toBe(4096);

    await expect(
      fetch(target, { method: "POST", headers, body: buffer, signal }),
    ).rejects.toBe(signal.reason);

    // ...and none of it became a syscall.
    expect(t.entered).not.toContain(target);
    expect(t.events).not.toContain(`headers:${target}`);
    expect(t.events).not.toContain(`body:${target}`);
    expect(t.blocked).toEqual([target]);
    expect(t.events.indexOf(`blocked:${target}`)).toBeGreaterThan(t.abortAt());
  });

  it("blocks even when allocation happened before the refusal was decided", async () => {
    const target = "http://10.1.2.3/internal";
    // Allocate FIRST, then run the operation that refuses, then attempt the
    // write: the classic "prepared, then invalidated" ordering.
    const { headers, buffer } = allocatePreparedRequest(target);
    const { t, signal } = await refuse(target);

    await expect(
      fetch(target, { method: "PUT", headers, body: buffer, signal }),
    ).rejects.toBe(signal.reason);

    expect(t.entered).not.toContain(target);
    expect(t.events.filter((e) => e.startsWith("headers:")).map((e) => e.slice(8))).not.toContain(
      target,
    );
  });

  it("blocks every one of several prepared hops, each before entering the transport", async () => {
    const target = "https://printer.local/status";
    const { t, signal } = await refuse(target);
    const prepared = [1, 2, 3].map((i) => ({
      url: `${target}?hop=${i}`,
      ...allocatePreparedRequest(`${target}?hop=${i}`),
    }));

    for (const p of prepared) {
      await expect(
        fetch(p.url, { method: "POST", headers: p.headers, body: p.buffer, signal }),
      ).rejects.toBe(signal.reason);
    }

    expect(t.entered).toEqual(["https://a.example/start"]);
    expect(t.blocked).toEqual(prepared.map((p) => p.url));
    // Every block strictly follows the abort — no interleaving.
    const abortAt = t.abortAt();
    for (const p of prepared) {
      expect(t.events.indexOf(`blocked:${p.url}`)).toBeGreaterThan(abortAt);
    }
  });

  it("blocks concurrently prepared writes without any of them entering the transport", async () => {
    const target = "https://vault.internal/bulk";
    const { t, signal } = await refuse(target);

    const results = await Promise.allSettled(
      [0, 1, 2, 3, 4].map((i) => {
        const { headers, buffer } = allocatePreparedRequest(`${target}/${i}`);
        return fetch(`${target}/${i}`, { method: "POST", headers, body: buffer, signal });
      }),
    );

    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(t.events.filter((e) => e.startsWith("enter:"))).toEqual([
      "enter:https://a.example/start",
    ]);
    expect(t.blocked).toHaveLength(5);
  });
});

// -------------------------------------------- 3. Admitted writes still commit
describe("admitted hops still pass through enter → headers in order", () => {
  it("logs entry and header commitment for every admitted hop, and never aborts", async () => {
    const t = serveTimeline({
      "https://c0.example/x": () => redirect("https://c1.example/x"),
      "https://c1.example/x": () => ok(),
    });

    const result = await fetchSource("https://c0.example/x");

    expect(result.ok).toBe(true);
    expect(t.events.filter((e) => !e.startsWith("resolve:"))).toEqual([
      "enter:https://c0.example/x",
      "headers:https://c0.example/x",
      "enter:https://c1.example/x",
      "headers:https://c1.example/x",
    ]);
    expect(t.abortAt()).toBe(-1);
    expect(t.blocked).toEqual([]);
    // No hop ever committed body bytes: the adapter only issues bare GETs.
    expect(t.events.some((e) => e.startsWith("body:"))).toBe(false);
  });
});
