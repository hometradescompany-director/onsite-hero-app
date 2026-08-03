// Steward Research — concurrent refusal stress tests.
//
// Refusal must hold under load. When many retrievals run at once and each one
// hits a refusable hop, every operation must abort its own controller with its
// own RetrievalRefusedError, and no operation may perform DNS resolution or a
// socket connect against its refused target — before or after any other
// operation's refusal is detected.
//
// Each concurrent operation gets its own hostname namespace (op<N>.example) so
// the shared traffic log can be attributed per operation, interleaving and all.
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

type Kind = "resolve" | "connect";

interface Call {
  kind: Kind;
  /** Hostname for a resolve; full URL for a connect. */
  target: string;
  /** Monotonic sequence number across all concurrent operations. */
  seq: number;
  /** Abort state of the signal at request time (connects only). */
  aborted?: boolean;
}

interface Log {
  calls: Call[];
  signals: AbortSignal[];
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/** Yield to the microtask/timer queue so concurrent chains truly interleave. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Serve a scripted set of routes to many concurrent callers, recording every
 * outbound call in one global ordered log. Responses resolve asynchronously so
 * the operations interleave rather than running to completion one at a time.
 */
function serveConcurrent(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): Log {
  const log: Log = { calls: [], signals: [] };
  let seq = 0;
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      log.calls.push({ kind: "resolve", target: name, seq: seq++ });
      await tick();
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return new Response(JSON.stringify(answer), { status: 200 });
    }
    const signal = init?.signal as AbortSignal | undefined;
    if (signal) log.signals.push(signal);
    log.calls.push({
      kind: "connect",
      target: url,
      seq: seq++,
      aborted: signal?.aborted ?? false,
    });
    await tick();
    const route = routes[url];
    if (!route) return new Response("no route", { status: 404 });
    return route();
  });
  return log;
}

const connectsFor = (log: Log, host: string) =>
  log.calls.filter((c) => c.kind === "connect" && c.target.includes(host));

const resolvesFor = (log: Log, host: string) =>
  log.calls.filter((c) => c.kind === "resolve" && c.target === host);

const OPS = 12;

// ------------------------------------------- 1. Many name-refused operations
describe("concurrent refusal stress: simultaneous name-refused hops", () => {
  it("refuses every operation without resolving or connecting to any target", async () => {
    const routes: Record<string, () => Response> = {};
    const targets: string[] = [];
    for (let i = 0; i < OPS; i++) {
      const target = `https://vault${i}.internal/keys`;
      targets.push(target);
      routes[`https://op${i}.example/start`] = () => redirect(target);
      routes[target] = () => ok("SHOULD NEVER BE SERVED");
    }
    const log = serveConcurrent(routes);

    const results = await Promise.all(
      Array.from({ length: OPS }, (_, i) => fetchSource(`https://op${i}.example/start`)),
    );

    for (let i = 0; i < OPS; i++) {
      expect(results[i].ok).toBe(false);
      expect(results[i].refused).toBe(true);
      expect(results[i].error).toMatch(/refused/i);
      // Exactly one connect per operation: its own origin, nothing else.
      expect(connectsFor(log, `op${i}.example`)).toHaveLength(1);
      expect(connectsFor(log, `vault${i}.internal`)).toHaveLength(0);
      expect(resolvesFor(log, `vault${i}.internal`)).toHaveLength(0);
    }
    // No refused target appears anywhere in the global traffic log.
    for (const target of targets) {
      expect(log.calls.some((c) => c.target === target)).toBe(false);
    }
  });

  it("aborts every operation's own signal, one refusal reason per operation", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i < OPS; i++) {
      routes[`https://op${i}.example/start`] = () => redirect(`http://10.0.0.${i + 1}/internal`);
    }
    const log = serveConcurrent(routes);

    await Promise.all(
      Array.from({ length: OPS }, (_, i) => fetchSource(`https://op${i}.example/start`)),
    );

    // Every operation had its own controller, and every one of them aborted.
    expect(log.signals.length).toBeGreaterThanOrEqual(OPS);
    expect(new Set(log.signals).size).toBe(log.signals.length);
    for (const signal of log.signals) {
      expect(signal.aborted).toBe(true);
      expect(isRetrievalRefusal(signal.reason)).toBe(true);
    }
    // Abort reasons are distinct instances — no cross-operation leakage.
    const reasons = log.signals.map((s) => s.reason as RetrievalRefusedError);
    expect(new Set(reasons).size).toBe(reasons.length);
  });
});

// ------------------------- 2. Mixed refusal causes racing against each other
describe("concurrent refusal stress: mixed refusal causes in flight together", () => {
  const causes = [
    { slug: "internal", location: (i: number) => `https://vault${i}.internal/keys` },
    { slug: "literal", location: (i: number) => `http://192.168.1.${i + 1}/admin` },
    { slug: "downgrade", location: (i: number) => `http://plain${i}.example/doc` },
    { slug: "scheme", location: () => "file:///etc/passwd" },
    { slug: "localhost", location: () => "http://localhost:9000/admin" },
  ];

  it("holds the guard for every cause with no traffic to any refused target", async () => {
    const routes: Record<string, () => Response> = {};
    const starts: string[] = [];
    causes.forEach((cause, ci) => {
      for (let i = 0; i < 4; i++) {
        const start = `https://op${ci}x${i}.example/start`;
        starts.push(start);
        const location = cause.location(i);
        routes[start] = () => redirect(location);
        routes[location] = () => ok("SHOULD NEVER BE SERVED");
      }
    });
    const log = serveConcurrent(routes);

    const results = await Promise.all(starts.map((url) => fetchSource(url)));

    expect(results.every((r) => r.ok === false && r.refused === true)).toBe(true);
    // Only the origins were ever contacted.
    const connects = log.calls.filter((c) => c.kind === "connect").map((c) => c.target);
    expect(new Set(connects)).toEqual(new Set(starts));
    for (const signal of log.signals) {
      expect(signal.aborted).toBe(true);
    }
  });

  it("keeps honest operations succeeding while refused ones abort alongside them", async () => {
    const routes: Record<string, () => Response> = {};
    const urls: Array<{ url: string; expectOk: boolean }> = [];
    for (let i = 0; i < OPS; i++) {
      const start = `https://op${i}.example/start`;
      const honest = i % 2 === 0;
      urls.push({ url: start, expectOk: honest });
      if (honest) {
        routes[start] = () => redirect(`https://good${i}.example/doc`);
        routes[`https://good${i}.example/doc`] = () => ok();
      } else {
        routes[start] = () => redirect(`https://vault${i}.internal/keys`);
      }
    }
    const log = serveConcurrent(routes);

    const results = await Promise.all(urls.map((u) => fetchSource(u.url)));

    results.forEach((result, i) => {
      expect(result.ok).toBe(urls[i].expectOk);
      if (!urls[i].expectOk) expect(result.refused).toBe(true);
    });
    // A refusal in one operation never suppressed a sibling's admitted hop.
    for (let i = 0; i < OPS; i += 2) {
      expect(connectsFor(log, `good${i}.example`)).toHaveLength(1);
    }
    // And never produced traffic to a refused target.
    for (let i = 1; i < OPS; i += 2) {
      expect(connectsFor(log, `vault${i}.internal`)).toHaveLength(0);
      expect(resolvesFor(log, `vault${i}.internal`)).toHaveLength(0);
    }
  });
});

// ----------------- 3. Rebinding under load: resolved once, never connected to
describe("concurrent refusal stress: simultaneous rebinding refusals", () => {
  it("resolves each rebinding host at most once and connects to none", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i < OPS; i++) {
      routes[`https://op${i}.example/start`] = () => redirect(`https://rebind${i}.example/target`);
      routes[`https://rebind${i}.example/target`] = () => ok("SHOULD NEVER BE SERVED");
    }
    const log = serveConcurrent(routes, (name) =>
      name.startsWith("rebind") ? ["10.0.0.1"] : [],
    );

    const results = await Promise.all(
      Array.from({ length: OPS }, (_, i) => fetchSource(`https://op${i}.example/start`)),
    );

    for (let i = 0; i < OPS; i++) {
      expect(results[i].ok).toBe(false);
      expect(results[i].error).toMatch(/private address/i);
      // Caught by resolution (A/AAAA is one admission check), never contacted.
      expect(resolvesFor(log, `rebind${i}.example`).length).toBeGreaterThan(0);
      expect(resolvesFor(log, `rebind${i}.example`).length).toBeLessThanOrEqual(2);
      expect(connectsFor(log, `rebind${i}.example`)).toHaveLength(0);
    }
  });

  it("issues no connect anywhere after the first refusal is detected, per operation", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i < OPS; i++) {
      routes[`https://op${i}.example/1`] = () => redirect(`https://mid${i}.example/2`);
      routes[`https://mid${i}.example/2`] = () => redirect(`https://rebind${i}.example/3`);
      routes[`https://rebind${i}.example/3`] = () => redirect(`https://beyond${i}.example/4`);
      routes[`https://beyond${i}.example/4`] = () => ok("SHOULD NEVER BE SERVED");
    }
    const log = serveConcurrent(routes, (name) =>
      name.startsWith("rebind") ? ["127.0.0.1"] : [],
    );

    await Promise.all(
      Array.from({ length: OPS }, (_, i) => fetchSource(`https://op${i}.example/1`)),
    );

    for (let i = 0; i < OPS; i++) {
      // Each operation stopped exactly at its refusal: two admitted connects.
      expect(connectsFor(log, `op${i}.example`)).toHaveLength(1);
      expect(connectsFor(log, `mid${i}.example`)).toHaveLength(1);
      // Nothing at or beyond the refused hop was resolved or contacted.
      expect(connectsFor(log, `rebind${i}.example`)).toHaveLength(0);
      expect(connectsFor(log, `beyond${i}.example`)).toHaveLength(0);
      expect(resolvesFor(log, `beyond${i}.example`)).toHaveLength(0);
    }
  });
});

// --------------------------------- 4. Loops and hop limits under concurrency
describe("concurrent refusal stress: loops and hop limits under load", () => {
  it("terminates every looping operation without extra traffic", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i < OPS; i++) {
      routes[`https://op${i}.example/one`] = () => redirect(`https://op${i}.example/two`);
      routes[`https://op${i}.example/two`] = () => redirect(`https://op${i}.example/one`);
    }
    const log = serveConcurrent(routes);

    const results = await Promise.all(
      Array.from({ length: OPS }, (_, i) => fetchSource(`https://op${i}.example/one`)),
    );

    for (let i = 0; i < OPS; i++) {
      expect(results[i].ok).toBe(false);
      expect(results[i].error).toMatch(/loop/i);
      // Two connects only — the loop is never walked a third time.
      expect(connectsFor(log, `op${i}.example`)).toHaveLength(2);
    }
  });

  it("stops every over-long chain at the hop limit and contacts nothing beyond", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i < OPS; i++) {
      for (let h = 0; h <= MAX_REDIRECTS + 2; h++) {
        routes[`https://op${i}h${h}.example/`] = () =>
          redirect(`https://op${i}h${h + 1}.example/`);
      }
    }
    const log = serveConcurrent(routes);

    const results = await Promise.all(
      Array.from({ length: OPS }, (_, i) => fetchSource(`https://op${i}h0.example/`)),
    );

    for (let i = 0; i < OPS; i++) {
      expect(results[i].ok).toBe(false);
      expect(results[i].error).toMatch(/more than/i);
      const beyond = `op${i}h${MAX_REDIRECTS + 1}.example`;
      expect(connectsFor(log, beyond)).toHaveLength(0);
      expect(resolvesFor(log, beyond)).toHaveLength(0);
    }
  });
});

// ---------------------------------- 5. Inadmissible origins in a large batch
describe("concurrent refusal stress: inadmissible origins in a batch", () => {
  it("rejects every inadmissible origin with zero outbound traffic", async () => {
    const origins = [
      "http://169.254.169.254/latest/meta-data/",
      "http://127.0.0.1/admin",
      "https://vault.internal/keys",
      "file:///etc/passwd",
      "http://localhost:9000/admin",
      "https://printer.local/status",
    ];
    const log = serveConcurrent({});

    const settled = await Promise.allSettled(origins.map((url) => fetchSource(url)));

    expect(settled.every((s) => s.status === "rejected")).toBe(true);
    for (const outcome of settled) {
      if (outcome.status === "rejected") {
        expect(isRetrievalRefusal(outcome.reason)).toBe(true);
      }
    }
    expect(log.calls).toEqual([]);
  });
});
