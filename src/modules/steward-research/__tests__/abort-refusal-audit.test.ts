// Steward Research — abort-triggered refusals are audited exactly once.
//
// An abort is the messiest way a retrieval can end: two actors (caller and
// adapter) can fire in either order, the abort handler can run more than once,
// and a listener could plausibly append a second refused hop or rewrite an
// already-recorded one. The audit trail must not care. This suite asserts:
//
//   1. exactly one audit event per observed hop — no duplicates, no phantom
//      refused hop invented by the abort path
//   2. diagnostics carry the correct hopIndex and chainDepth for where the
//      chain actually stopped
//   3. the original redirect status codes (301/302/303/307/308) survive the
//      abortion verbatim, and a refusal that was already decided keeps its own
//      code rather than being overwritten by the later caller abort
import { describe, it, expect, vi, afterEach } from "vitest";

import { fetchSource } from "@/modules/steward-research/lib/fetch-adapter.server";
import {
  redirectHopEvents,
  REDIRECT_FOLLOWED_EVENT,
  REDIRECT_REFUSED_EVENT,
} from "@/modules/steward-research/lib/redirect-audit";

afterEach(() => {
  vi.restoreAllMocks();
});

const MISSION = "mission-abort-audit";

const redirect = (location: string, status: number) =>
  new Response(null, { status, headers: { location } });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/**
 * Serves a chain and lets a test fire a caller abort at an exact dial index.
 * DoH lookups are answered inline so host admission never touches the network.
 */
function serveChain(
  routes: Record<string, () => Response>,
  opts: { dns?: (name: string) => string[]; onDial?: (url: string, index: number) => void } = {},
) {
  const dns = opts.dns ?? (() => []);
  const dials: string[] = [];
  let index = 0;

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      return new Response(
        JSON.stringify(addresses.length ? { Answer: addresses.map((data) => ({ type: 1, data })) } : {}),
        { status: 200 },
      );
    }
    opts.onDial?.(url, index++);
    if (init?.signal?.aborted) throw init.signal.reason ?? new Error("aborted");
    dials.push(url);
    const route = routes[url];
    return route ? route() : new Response("no route", { status: 404 });
  });

  return { dials };
}

/** Build a chain where hop i answers with `statuses[i]`. */
function statusChain(statuses: number[]) {
  const urls = Array.from({ length: statuses.length + 1 }, (_, i) => `https://hop${i}.example/p`);
  const routes: Record<string, () => Response> = {};
  urls.forEach((url, i) => {
    const next = urls[i + 1];
    routes[url] = next ? () => redirect(next, statuses[i]!) : () => ok();
  });
  return { urls, routes };
}

/** Every audit event for one retrieval, plus the raw result. */
async function auditFor(url: string, signal?: AbortSignal) {
  const result = await fetchSource(url, signal ? { signal } : {});
  return { result, events: redirectHopEvents(MISSION, url, result.hops) };
}

// ------------------------------------------- 1. Exactly one event per hop
describe("abort audit: one event per observed hop, never more", () => {
  for (const cut of [1, 2, 3]) {
    it(`records ${cut} followed hop(s) and no phantom refused hop when aborted at dial ${cut}`, async () => {
      const { urls, routes } = statusChain([302, 302, 302, 302]);
      const controller = new AbortController();
      serveChain(routes, {
        onDial: (_url, index) => {
          if (index === cut) controller.abort();
        },
      });

      const { result, events } = await auditFor(urls[0]!, controller.signal);

      expect(result.refused).toBe(true);
      expect(events).toHaveLength(cut);
      expect(events.map((e) => e.name)).toEqual(Array(cut).fill(REDIRECT_FOLLOWED_EVENT));
      // hopIndex is dense, ordered and unique — no hop audited twice.
      expect(events.map((e) => e.payload!.hopIndex)).toEqual(
        Array.from({ length: cut }, (_, i) => i),
      );
      expect(new Set(events.map((e) => `${e.payload!.from}->${e.payload!.to}`)).size).toBe(cut);
    });
  }

  it("does not duplicate the trail when abort() is called repeatedly", async () => {
    const { urls, routes } = statusChain([302, 302, 302]);
    const controller = new AbortController();
    serveChain(routes, {
      onDial: (_url, index) => {
        if (index >= 2) {
          controller.abort();
          controller.abort();
          controller.abort();
        }
      },
    });

    const { result, events } = await auditFor(urls[0]!, controller.signal);

    expect(result.refused).toBe(true);
    expect(events).toHaveLength(2);
    expect(result.latch!.refreezeAttempts).toBeGreaterThanOrEqual(0);
    expect(result.latch!.frozenCode).toBe("caller_aborted");
  });

  it("keeps the trail stable when the caller aborts after the retrieval finished", async () => {
    const { urls, routes } = statusChain([301, 302]);
    const controller = new AbortController();
    serveChain(routes);

    const { result, events } = await auditFor(urls[0]!, controller.signal);
    expect(result.ok).toBe(true);
    const before = JSON.stringify(events);

    controller.abort();
    const after = JSON.stringify(redirectHopEvents(MISSION, urls[0]!, result.hops));

    expect(after).toBe(before);
    expect(events).toHaveLength(2);
    expect(events.every((e) => e.name === REDIRECT_FOLLOWED_EVENT)).toBe(true);
  });
});

// ------------------------------------------- 2. hopIndex and chainDepth
describe("abort audit: diagnostics carry the correct chain position", () => {
  for (const followed of [0, 1, 2, 3]) {
    it(`reports chainDepth ${followed} when the abort lands after ${followed} followed hop(s)`, async () => {
      const { urls, routes } = statusChain([302, 302, 302, 302]);
      const controller = new AbortController();
      serveChain(routes, {
        onDial: (_url, index) => {
          if (index === followed) controller.abort();
        },
      });

      const result = await fetchSource(urls[0]!, { signal: controller.signal });

      expect(result.diagnostics?.code).toBe("caller_aborted");
      expect(result.diagnostics?.chainDepth).toBe(followed);
      // The abort is decided at the transport, not inside a hop decision, so
      // it is attributed to the chain depth rather than a hop index.
      expect(result.diagnostics?.hopIndex).toBeNull();
      expect(result.hops.filter((h) => h.outcome === "followed")).toHaveLength(followed);
    });
  }

  it("matches chainDepth to the number of audited followed events", async () => {
    const { urls, routes } = statusChain([302, 303, 307, 308]);
    const controller = new AbortController();
    serveChain(routes, {
      onDial: (_url, index) => {
        if (index === 3) controller.abort();
      },
    });

    const { result, events } = await auditFor(urls[0]!, controller.signal);

    const followedEvents = events.filter((e) => e.name === REDIRECT_FOLLOWED_EVENT);
    expect(result.diagnostics?.chainDepth).toBe(followedEvents.length);
  });

  it("reports depth zero and no events when the caller aborts before the first dial", async () => {
    const { urls, routes } = statusChain([302, 302]);
    const controller = new AbortController();
    controller.abort();
    serveChain(routes);

    const { result, events } = await auditFor(urls[0]!, controller.signal);

    expect(result.refused).toBe(true);
    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(result.diagnostics?.chainDepth).toBe(0);
    expect(result.diagnostics?.hopIndex).toBeNull();
    expect(events).toEqual([]);
  });
});

// ------------------------------------------- 3. Status codes preserved
describe("abort audit: original redirect status codes survive the abortion", () => {
  it("audits each hop with the exact status the server returned", async () => {
    const statuses = [301, 302, 303, 307, 308];
    const { urls, routes } = statusChain(statuses);
    const controller = new AbortController();
    serveChain(routes, {
      onDial: (_url, index) => {
        if (index === 4) controller.abort();
      },
    });

    const { result, events } = await auditFor(urls[0]!, controller.signal);

    expect(result.refused).toBe(true);
    expect(events.map((e) => e.payload!.status)).toEqual(statuses.slice(0, 4));
    expect(result.hops.map((h) => h.status)).toEqual(statuses.slice(0, 4));
  });

  for (const status of [301, 302, 303, 307, 308]) {
    it(`preserves a ${status} on the last audited hop before the abort`, async () => {
      const { urls, routes } = statusChain([status, 302]);
      const controller = new AbortController();
      serveChain(routes, {
        onDial: (_url, index) => {
          if (index === 1) controller.abort();
        },
      });

      const { events } = await auditFor(urls[0]!, controller.signal);

      expect(events).toHaveLength(1);
      expect(events[0]!.payload!.status).toBe(status);
      expect(events[0]!.payload!.outcome).toBe("followed");
      expect(events[0]!.payload!.reason).toBeNull();
    });
  }

  it("never rewrites a status to the abort's own error shape", async () => {
    const { urls, routes } = statusChain([308, 307, 302]);
    const controller = new AbortController();
    serveChain(routes, {
      onDial: (_url, index) => {
        if (index === 2) controller.abort();
      },
    });

    const { result, events } = await auditFor(urls[0]!, controller.signal);

    // The failed retrieval reports no HTTP status of its own …
    expect(result.status).toBeNull();
    // … but the hops it did observe keep theirs, untouched.
    expect(events.map((e) => e.payload!.status)).toEqual([308, 307]);
  });
});

// ------------------ 4. A refusal already decided keeps its own diagnostics
describe("abort audit: a pre-existing refusal is not overwritten by the abort", () => {
  const dns = (name: string) => (name.includes("private") ? ["10.0.0.5"] : ["93.184.216.34"]);

  it("keeps the private-host refusal code, hopIndex and chainDepth", async () => {
    const routes = {
      "https://hop0.example/p": () => redirect("https://hop1.example/p", 301),
      "https://hop1.example/p": () => redirect("https://private.example/p", 307),
    };
    const controller = new AbortController();
    serveChain(routes, {
      // The caller aborts inside the very lookup that is about to expose the
      // private address, so both actors are live when the chain stops.
      dns: (name) => {
        if (name.includes("private")) {
          controller.abort();
          return ["10.0.0.5"];
        }
        return ["93.184.216.34"];
      },
    });

    const { result, events } = await auditFor("https://hop0.example/p", controller.signal);

    expect(result.refused).toBe(true);
    expect(result.diagnostics?.code).toBe("dns_private_address");
    expect(result.diagnostics?.hopIndex).toBe(1);
    expect(result.diagnostics?.chainDepth).toBe(1);

    // Exactly one refused hop is audited, at the hop that produced the redirect.
    const refused = events.filter((e) => e.name === REDIRECT_REFUSED_EVENT);
    expect(refused).toHaveLength(1);
    expect(refused[0]!.payload!.hopIndex).toBe(1);
    expect(refused[0]!.payload!.from).toBe("https://hop1.example/p");
    expect(refused[0]!.payload!.status).toBe(307);
    expect(refused[0]!.payload!.reason).toBeTruthy();
  });

  it("freezes the latch with the original refusal code, not caller_aborted", async () => {
    const routes = {
      "https://hop0.example/p": () => redirect("https://private.example/p", 302),
    };
    const controller = new AbortController();
    serveChain(routes, { dns });

    const result = await fetchSource("https://hop0.example/p", { signal: controller.signal });
    controller.abort();

    expect(result.latch!.frozenCode).toBe("dns_private_address");
    expect(result.diagnostics?.code).toBe("dns_private_address");
    expect(result.hops.filter((h) => h.outcome === "refused")).toHaveLength(1);
  });

  it("audits the refused hop exactly once even under a late abort", async () => {
    const routes = {
      "https://hop0.example/p": () => redirect("https://hop1.example/p", 303),
      "https://hop1.example/p": () => redirect("https://private.example/p", 308),
    };
    const controller = new AbortController();
    serveChain(routes, { dns });

    const { result } = await auditFor("https://hop0.example/p", controller.signal);
    controller.abort();

    const events = redirectHopEvents(MISSION, "https://hop0.example/p", result.hops);
    expect(events).toHaveLength(2);
    expect(events.map((e) => e.name)).toEqual([
      REDIRECT_FOLLOWED_EVENT,
      REDIRECT_REFUSED_EVENT,
    ]);
    expect(events.map((e) => e.payload!.status)).toEqual([303, 308]);
    expect(events.map((e) => e.payload!.hopIndex)).toEqual([0, 1]);
  });
});
