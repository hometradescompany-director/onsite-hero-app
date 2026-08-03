// Steward Research — abort-on-refusal tests.
//
// A refusal is a cancellation, not a return value. When the adapter declines a
// redirect hop it must abort the operation's AbortController, so that:
//   * the still-open response stream of the offending hop is torn down, and
//   * the shared signal is already aborted before any further network I/O
//     could begin — a late or racing request cannot escape the refusal.
//
// Every case captures the signal handed to `fetch` and asserts its state and
// the exact moment it flipped.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface Trace {
  /** Retrieval URLs in the order they were requested. */
  calls: string[];
  /** The signal handed to each retrieval request. */
  signals: AbortSignal[];
  /** Aborted-state of the shared signal captured at each request time. */
  abortedAtRequest: boolean[];
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/** Serves a scripted chain while tracing abort-signal state per request. */
function serveTraced(routes: Record<string, () => Response>): Trace {
  const trace: Trace = { calls: [], signals: [], abortedAtRequest: [] };
  vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response("no answer", { status: 404 }));
    }
    const signal = init?.signal as AbortSignal | undefined;
    trace.calls.push(url);
    if (signal) {
      trace.signals.push(signal);
      trace.abortedAtRequest.push(signal.aborted);
    }
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });
  return trace;
}

/** The operation-wide controller is shared across every hop. */
function sharedSignal(trace: Trace): AbortSignal {
  expect(trace.signals.length).toBeGreaterThan(0);
  for (const signal of trace.signals) expect(signal).toBe(trace.signals[0]);
  return trace.signals[0]!;
}

// ------------------------------------------- 1. Refusals abort the operation
describe("abort on refusal: the operation is cancelled, not merely returned", () => {
  const cases: Array<{ name: string; target: string; match: RegExp }> = [
    { name: "a private IP hop", target: "http://10.0.0.7/internal", match: /refused/i },
    { name: "a loopback hop", target: "http://127.0.0.1/admin", match: /refused/i },
    { name: "a metadata-service hop", target: "http://169.254.169.254/latest/", match: /refused/i },
    { name: "an internal-domain hop", target: "https://vault.internal/keys", match: /refused/i },
    { name: "an https-to-http downgrade", target: "http://a.example/plain", match: /downgrade/i },
  ];

  for (const { name, target, match } of cases) {
    it(`aborts the controller when refusing ${name}`, async () => {
      const trace = serveTraced({
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.ok).toBe(false);
      expect(result.error).toMatch(match);
      // The signal was live for the admitted request...
      expect(trace.abortedAtRequest).toEqual([false]);
      // ...and is aborted by the time the refusal returns.
      expect(sharedSignal(trace).aborted).toBe(true);
      // No I/O ever started against the refused target.
      expect(trace.calls).toEqual(["https://a.example/start"]);
    });
  }

  it("aborts when a redirect carries no Location header", async () => {
    const trace = serveTraced({
      "https://a.example/start": () => new Response("body", { status: 302 }),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(false);
    expect(sharedSignal(trace).aborted).toBe(true);
  });

  it("aborts when a redirect loop is refused, with no request after the abort", async () => {
    const trace = serveTraced({
      "https://a.example/one": () => redirect("https://a.example/two"),
      "https://a.example/two": () => redirect("https://a.example/one"),
    });

    const result = await fetchSource("https://a.example/one");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/loop/i);
    // Every request that WAS issued started on a live signal.
    expect(trace.abortedAtRequest.every((a) => a === false)).toBe(true);
    expect(sharedSignal(trace).aborted).toBe(true);
    expect(trace.calls).toEqual(["https://a.example/one", "https://a.example/two"]);
  });

  it("aborts when the hop limit is exhausted", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 2; i++) {
      routes[`https://a.example/h${i}`] = () => redirect(`https://a.example/h${i + 1}`);
    }
    const trace = serveTraced(routes);

    const result = await fetchSource("https://a.example/h0");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/more than/i);
    expect(trace.calls).toHaveLength(MAX_REDIRECTS + 1);
    expect(sharedSignal(trace).aborted).toBe(true);
  });

  it("aborts when a mid-chain hop rebinds to a private address", async () => {
    const trace: Trace = { calls: [], signals: [], abortedAtRequest: [] };
    vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith("https://dns.google/resolve")) {
        const name = new URL(url).searchParams.get("name");
        const answer =
          name === "rebind.example" ? { Answer: [{ type: 1, data: "10.0.0.1" }] } : {};
        return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
      }
      const signal = init?.signal as AbortSignal;
      trace.calls.push(url);
      trace.signals.push(signal);
      trace.abortedAtRequest.push(signal.aborted);
      if (url === "https://a.example/1") {
        return Promise.resolve(redirect("https://rebind.example/target"));
      }
      return Promise.resolve(ok("SHOULD NEVER BE SERVED"));
    });

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/private address/i);
    expect(trace.calls).toEqual(["https://a.example/1"]);
    expect(sharedSignal(trace).aborted).toBe(true);
  });

  it("refuses the origin before any network I/O at all", async () => {
    const trace = serveTraced({});

    // The origin is rejected before the controller is even armed, so the
    // refusal surfaces as a throw rather than a cancelled operation.
    await expect(
      fetchSource("http://169.254.169.254/latest/meta-data/"),
    ).rejects.toThrow(/refused/i);

    // Not a single request was issued, so there is nothing to cancel.
    expect(trace.calls).toEqual([]);
  });

});

// --------------------------------- 2. Success and abort-state interaction
describe("abort on refusal: successful chains are not cancelled prematurely", () => {
  it("leaves the signal live through an honest multi-hop chain", async () => {
    const trace = serveTraced({
      "https://a.example/1": () => redirect("https://a.example/2", 301),
      "https://a.example/2": () => redirect("https://a.example/3", 307),
      "https://a.example/3": () => ok(),
    });

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(true);
    expect(trace.abortedAtRequest).toEqual([false, false, false]);
    expect(sharedSignal(trace).aborted).toBe(false);
  });

  it("aborts only once, leaving a single terminal signal state", async () => {
    const trace = serveTraced({
      "https://a.example/start": () => redirect("http://10.0.0.7/internal"),
    });
    const aborts: string[] = [];

    const result = await fetchSource("https://a.example/start");
    const signal = sharedSignal(trace);
    signal.addEventListener("abort", () => aborts.push("late"));

    expect(result.ok).toBe(false);
    expect(signal.aborted).toBe(true);
    // Already aborted: no further abort events can fire on this operation.
    expect(aborts).toEqual([]);
  });
});
