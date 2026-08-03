// Steward Research — post-refusal quiescence tests.
//
// Refusal must be total. Once a hop is declined, the adapter must perform no
// further work on that target: no DNS resolution attempt for its hostname, and
// no socket connect attempt to it. A refusal that still resolves the name leaks
// the target to a resolver; a refusal that still connects defeats the guard.
//
// Every case records a single ordered timeline of ALL outbound traffic —
// resolver lookups and retrieval requests alike — and asserts the timeline ends
// at the refusal, with nothing addressed to the refused host anywhere in it.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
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
}

interface Timeline {
  calls: Call[];
  resolves: string[];
  connects: string[];
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/**
 * Serve a scripted chain, recording every outbound call in order.
 *
 * `dns` decides what the resolver answers per hostname; an empty array is an
 * inconclusive answer (fail-open by design).
 */
function serveTimeline(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): Timeline {
  const timeline: Timeline = { calls: [], resolves: [], connects: [] };
  vi.stubGlobal("fetch", (input: string) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      // A and AAAA are two lookups for one hostname; record the hostname once
      // per lookup so an unexpected extra probe is still visible.
      timeline.calls.push({ kind: "resolve", target: name });
      timeline.resolves.push(name);
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }
    timeline.calls.push({ kind: "connect", target: url });
    timeline.connects.push(url);
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });
  return timeline;
}

const hostOf = (url: string) => new URL(url).hostname;

/**
 * Assert the refused target was never resolved and never connected to, and
 * that the timeline stopped: the refusal is the last thing that happened.
 */
function expectQuietAfterRefusal(
  timeline: Timeline,
  refusedTarget: string,
  expectedConnects: string[],
) {
  // No socket connect attempt to the refused target, ever.
  expect(timeline.connects).toEqual(expectedConnects);
  expect(timeline.connects).not.toContain(refusedTarget);
  // Nothing happened after the admission check that produced the refusal: the
  // only calls permitted past the final connect are the A/AAAA lookups of the
  // hop being admitted, and never more than that pair.
  const lastConnectIndex = timeline.calls.map((c) => c.kind).lastIndexOf("connect");
  const trailing = timeline.calls.slice(lastConnectIndex + 1);
  expect(trailing.every((c) => c.kind === "resolve")).toBe(true);
  expect(trailing.length).toBeLessThanOrEqual(2);
}

// ------------------------------- 1. Name-refusable hops: no lookup at all
describe("post-refusal quiescence: refused hostnames are never resolved", () => {
  const nameCases: Array<{ name: string; target: string; match: RegExp }> = [
    { name: "an internal-domain target", target: "https://vault.internal/keys", match: /refused/i },
    { name: "a .local target", target: "https://printer.local/status", match: /refused/i },
    { name: "a localhost target", target: "http://localhost:9000/admin", match: /refused/i },
    { name: "an https-to-http downgrade", target: "http://mirror.example/plain", match: /downgrade/i },
  ];

  for (const { name, target, match } of nameCases) {
    it(`performs zero DNS lookups for ${name}`, async () => {
      const timeline = serveTimeline({
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.ok).toBe(false);
      expect(result.error).toMatch(match);
      // The refused hostname was never handed to a resolver.
      expect(timeline.resolves).not.toContain(hostOf(target));
      // Only the origin was ever resolved, and only the origin connected.
      expect(new Set(timeline.resolves)).toEqual(new Set(["a.example"]));
      expectQuietAfterRefusal(timeline, target, ["https://a.example/start"]);
    });
  }

  it("performs zero lookups and zero connects for an IP-literal private target", async () => {
    const target = "http://10.0.0.7/internal";
    const timeline = serveTimeline({
      "https://a.example/start": () => redirect(target),
      [target]: () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(false);
    // An IP literal needs no resolution and gets none.
    expect(timeline.resolves).not.toContain("10.0.0.7");
    expectQuietAfterRefusal(timeline, target, ["https://a.example/start"]);
  });

  it("performs zero lookups when the Location header cannot be parsed", async () => {
    const timeline = serveTimeline({
      "https://a.example/start": () => redirect("http://[not-an-address"),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(false);
    expect(new Set(timeline.resolves)).toEqual(new Set(["a.example"]));
    expect(timeline.connects).toEqual(["https://a.example/start"]);
  });

  it("performs zero lookups when a redirect carries no Location header", async () => {
    const timeline = serveTimeline({
      "https://a.example/start": () => new Response("body", { status: 302 }),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(false);
    expect(new Set(timeline.resolves)).toEqual(new Set(["a.example"]));
    expect(timeline.connects).toEqual(["https://a.example/start"]);
  });

  it("performs zero lookups for a non-http scheme target", async () => {
    const timeline = serveTimeline({
      "https://a.example/start": () => redirect("file:///etc/passwd"),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(false);
    expect(new Set(timeline.resolves)).toEqual(new Set(["a.example"]));
    expect(timeline.connects).toEqual(["https://a.example/start"]);
  });
});

// ------------------- 2. Resolution-refusable hops: lookup once, never connect
describe("post-refusal quiescence: a rebinding host is resolved once, then dropped", () => {
  it("issues no connect attempt after a hop resolves private", async () => {
    const target = "https://rebind.example/target";
    const timeline = serveTimeline(
      {
        "https://a.example/1": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["10.0.0.1"] : []),
    );

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/private address/i);
    // The hop was resolved (that is how it was caught) but never connected to.
    expect(timeline.resolves).toContain("rebind.example");
    expectQuietAfterRefusal(timeline, target, ["https://a.example/1"]);
  });

  it("does not re-resolve the refused host after refusal is detected", async () => {
    const timeline = serveTimeline(
      {
        "https://a.example/1": () => redirect("https://rebind.example/target"),
      },
      (name) => (name === "rebind.example" ? ["10.0.0.1"] : []),
    );

    await fetchSource("https://a.example/1");

    const rebindLookups = timeline.resolves.filter((h) => h === "rebind.example");
    // A and AAAA are one admission check; nothing probes the host again.
    expect(rebindLookups.length).toBeLessThanOrEqual(2);
    // And the last resolver call is not a retry issued after the refusal.
    const afterLastConnect = timeline.calls
      .slice(timeline.calls.lastIndexOf(timeline.calls.filter((c) => c.kind === "connect").pop()!))
      .filter((c) => c.kind === "connect");
    expect(afterLastConnect).toHaveLength(1);
  });

  it("stops resolving further hops once the chain is refused", async () => {
    const timeline = serveTimeline(
      {
        "https://a.example/1": () => redirect("https://b.example/2"),
        "https://b.example/2": () => redirect("https://rebind.example/3"),
        "https://rebind.example/3": () => redirect("https://c.example/4"),
        "https://c.example/4": () => ok("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["127.0.0.1"] : []),
    );

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(false);
    // c.example lies beyond the refusal: never resolved, never connected.
    expect(timeline.resolves).not.toContain("c.example");
    expect(timeline.connects).toEqual([
      "https://a.example/1",
      "https://b.example/2",
    ]);
  });
});

// ------------------------------------- 3. Loops and limits go equally quiet
describe("post-refusal quiescence: loops and hop limits stop all traffic", () => {
  it("performs no lookup or connect for a looping target", async () => {
    const timeline = serveTimeline({
      "https://a.example/one": () => redirect("https://a.example/two"),
      "https://a.example/two": () => redirect("https://a.example/one"),
    });

    const result = await fetchSource("https://a.example/one");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/loop/i);
    expect(timeline.connects).toEqual([
      "https://a.example/one",
      "https://a.example/two",
    ]);
    // The loop target is not resolved a third time on the way out.
    const last = timeline.calls[timeline.calls.length - 1];
    expect(last).toEqual({ kind: "connect", target: "https://a.example/two" });
  });

  it("performs no lookup for the hop beyond the redirect limit", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 2; i++) {
      routes[`https://h${i}.example/`] = () => redirect(`https://h${i + 1}.example/`);
    }
    const timeline = serveTimeline(routes);

    const result = await fetchSource("https://h0.example/");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/more than/i);
    expect(timeline.connects).toHaveLength(MAX_REDIRECTS + 1);
    // The host one past the limit is never resolved and never contacted.
    const beyond = `h${MAX_REDIRECTS + 1}.example`;
    expect(timeline.resolves).not.toContain(beyond);
    expect(timeline.connects).not.toContain(`https://${beyond}/`);
  });
});

// ----------------------------------- 4. Origin refusal: total silence
describe("post-refusal quiescence: an inadmissible origin generates no traffic", () => {
  const origins = [
    "http://169.254.169.254/latest/meta-data/",
    "http://127.0.0.1/admin",
    "https://vault.internal/keys",
    "file:///etc/passwd",
  ];

  for (const origin of origins) {
    it(`makes zero outbound calls for ${origin}`, async () => {
      const timeline = serveTimeline({});

      await expect(fetchSource(origin)).rejects.toThrow();

      expect(timeline.calls).toEqual([]);
      expect(timeline.resolves).toEqual([]);
      expect(timeline.connects).toEqual([]);
    });
  }
});

// -------------------------------- 5. Honest chains still resolve and connect
describe("post-refusal quiescence: admitted hops are resolved and contacted", () => {
  it("resolves and connects to every admitted hop, and nothing more", async () => {
    const timeline = serveTimeline({
      "https://a.example/1": () => redirect("https://b.example/2"),
      "https://b.example/2": () => ok(),
    });

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(true);
    expect(new Set(timeline.resolves)).toEqual(new Set(["a.example", "b.example"]));
    expect(timeline.connects).toEqual([
      "https://a.example/1",
      "https://b.example/2",
    ]);
  });
});
