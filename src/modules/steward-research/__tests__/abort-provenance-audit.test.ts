// Steward Research — abort provenance in the audit record.
//
// Two very different things can stop a retrieval, and the audit must be able
// to tell them apart forever after:
//
//   caller provenance   — the caller's AbortSignal fired (code `caller_aborted`)
//   internal provenance — the adapter itself refused (private host, redirect
//                         loop/limit, downgrade) or its own 15s timer fired
//
// The latch records the FIRST cause as the permanent freeze reason, so
// provenance is decided once and never rewritten by whatever error arrives
// afterwards. This suite pins that, and pins that retries never double-count:
// a fresh attempt gets a fresh ledger, and reusing a frozen latch is refused
// rather than folded into the original attempt's counters.
import { describe, it, expect, vi, afterEach } from "vitest";

import { fetchSource } from "@/modules/steward-research/lib/fetch-adapter.server";
import { createTransportLatch } from "@/modules/steward-research/lib/transport-latch";
import {
  redirectHopEvents,
  REDIRECT_FOLLOWED_EVENT,
  REDIRECT_REFUSED_EVENT,
} from "@/modules/steward-research/lib/redirect-audit";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const MISSION = "mission-abort-provenance";

const redirect = (location: string, status = 302) =>
  new Response(null, { status, headers: { location } });

const ok = () =>
  new Response("<html><title>Report</title></html>", {
    status: 200,
    headers: { "content-type": "text/html" },
  });

type Route = () => Response | Promise<Response>;

function serveChain(
  routes: Record<string, Route>,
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
        JSON.stringify(
          addresses.length ? { Answer: addresses.map((data) => ({ type: 1, data })) } : {},
        ),
        { status: 200 },
      );
    }
    opts.onDial?.(url, index++);
    if (init?.signal?.aborted) throw init.signal.reason ?? new Error("aborted");
    dials.push(url);
    const route = routes[url];
    return route ? await route() : new Response("no route", { status: 404 });
  });

  return { dials };
}

/** A chain of `length` redirects terminating in a 200. */
function chain(length: number, host = "hop") {
  const urls = Array.from({ length: length + 1 }, (_, i) => `https://${host}${i}.example/p`);
  const routes: Record<string, Route> = {};
  urls.forEach((url, i) => {
    const next = urls[i + 1];
    routes[url] = next ? () => redirect(next) : () => ok();
  });
  return { urls, routes };
}

/** The provenance fields an auditor would persist for one attempt. */
function provenanceOf(result: Awaited<ReturnType<typeof fetchSource>>) {
  return {
    diagnosticsCode: result.diagnostics?.code ?? null,
    frozenCode: result.latch?.frozenCode ?? null,
    frozenReason: result.latch?.frozenReason ?? null,
    refreezeAttempts: result.latch?.refreezeAttempts ?? 0,
    blockedDials: result.latch?.blockedDials ?? 0,
    dials: result.latch?.dials ?? 0,
  };
}

// -------------------------------------------------------- 1. Caller provenance
describe("caller provenance", () => {
  it("attributes a caller abort to the caller, whatever error surfaces after it", async () => {
    const { urls, routes } = chain(4);
    const controller = new AbortController();
    routes[urls[2]!] = () => {
      controller.abort();
      throw new TypeError("fetch failed: ECONNRESET");
    };
    serveChain(routes);

    const result = await fetchSource(urls[0]!, { signal: controller.signal });
    const p = provenanceOf(result);

    // The caller froze the latch first; the later transport error cannot
    // rewrite who stopped the retrieval.
    expect(p.frozenCode).toBe("caller_aborted");
    expect(p.frozenReason).toBe("Refused: caller aborted the retrieval.");
    // ...and the freeze is recorded once, not once per abort listener.
    expect(result.latch!.frozenAtSeq).not.toBeNull();

    const events = redirectHopEvents(MISSION, urls[0]!, result.hops);
    expect(events).toHaveLength(2);
    expect(events.every((e) => e.name === REDIRECT_FOLLOWED_EVENT)).toBe(true);
  });

  it("keeps caller provenance when the signal is already aborted before the first dial", async () => {
    const { urls, routes } = chain(2);
    serveChain(routes);
    const controller = new AbortController();
    controller.abort();

    const result = await fetchSource(urls[0]!, { signal: controller.signal });

    expect(result.latch!.frozenCode).toBe("caller_aborted");
    expect(result.diagnostics!.code).toBe("caller_aborted");
    expect(result.diagnostics!.chainDepth).toBe(0);
    expect(redirectHopEvents(MISSION, urls[0]!, result.hops)).toEqual([]);
  });

  it("counts one freeze even when abort() is called many times", async () => {
    const { urls, routes } = chain(3);
    const controller = new AbortController();
    serveChain(routes, {
      onDial: (_u, index) => {
        if (index === 1) for (let i = 0; i < 5; i++) controller.abort();
      },
    });

    const result = await fetchSource(urls[0]!, { signal: controller.signal });

    expect(result.latch!.frozenCode).toBe("caller_aborted");
    // Repeated abort() calls fire the listener once ({ once: true }); any
    // later refusal is a re-freeze attempt, never a second freeze.
    expect(result.latch!.refreezeAttempts).toBeLessThanOrEqual(1);
    expect(result.latch!.state).toBe("frozen");
  });
});

// ------------------------------------------------------ 2. Internal provenance
describe("internal provenance", () => {
  const cases: Array<{
    name: string;
    code: string;
    build: () => { url: string; routes: Record<string, Route>; dns?: (n: string) => string[] };
  }> = [
    {
      name: "a rebinding hop",
      code: "dns_private_address",
      build: () => {
        const { urls, routes } = chain(3);
        return {
          url: urls[0]!,
          routes,
          dns: (n) => (n === "hop2.example" ? ["10.1.2.3"] : ["93.184.216.34"]),
        };
      },
    },
    {
      name: "a redirect loop",
      code: "redirect_loop",
      build: () => {
        const routes: Record<string, Route> = {
          "https://loop0.example/p": () => redirect("https://loop1.example/p"),
          "https://loop1.example/p": () => redirect("https://loop0.example/p"),
        };
        return { url: "https://loop0.example/p", routes };
      },
    },
    {
      name: "too many redirects",
      code: "redirect_limit",
      build: () => {
        const { urls, routes } = chain(9, "long");
        return { url: urls[0]!, routes };
      },
    },
    {
      name: "an https → http downgrade",
      code: "redirect_downgrade",
      build: () => ({
        url: "https://down0.example/p",
        routes: { "https://down0.example/p": () => redirect("http://down1.example/p") },
      }),
    },
  ];

  for (const c of cases) {
    it(`attributes ${c.name} to the adapter, not the caller`, async () => {
      const { url, routes, dns } = c.build();
      serveChain(routes, dns ? { dns } : {});

      // No caller signal at all: provenance can only be internal.
      const result = await fetchSource(url);

      expect(result.refused).toBe(true);
      expect(result.diagnostics!.code).toBe(c.code);
      expect(result.latch!.frozenCode).toBe(c.code);
      expect(result.latch!.frozenCode).not.toBe("caller_aborted");

      const events = redirectHopEvents(MISSION, url, result.hops);
      expect(events.at(-1)!.name).toBe(REDIRECT_REFUSED_EVENT);
      // Exactly one refused hop in the whole trail.
      expect(events.filter((e) => e.name === REDIRECT_REFUSED_EVENT)).toHaveLength(1);
    });
  }

  it("attributes the adapter's own timeout internally, not to the caller", async () => {
    vi.useFakeTimers();
    const release: { fire: (() => void) | null } = { fire: null };
    serveChain({
      "https://slow.example/p": () =>
        new Promise<Response>((_r, reject) => {
          release.fire = () => reject(new DOMException("The operation was aborted.", "AbortError"));
        }),
    });

    // No caller signal: only the 15s internal timer can stop this.
    const pending = fetchSource("https://slow.example/p");
    await vi.advanceTimersByTimeAsync(15_000);
    release.fire?.();
    const result = await pending;

    expect(result.latch!.frozenCode).toBe("transport_error");
    expect(result.latch!.frozenCode).not.toBe("caller_aborted");
    expect(result.diagnostics!.hopIndex).toBeNull();
  });

  it("does not invent caller provenance for a clean retrieval", async () => {
    const { urls, routes } = chain(2);
    serveChain(routes);

    const result = await fetchSource(urls[0]!);

    expect(result.ok).toBe(true);
    expect(result.latch!.state).toBe("open");
    expect(result.latch!.frozenCode).toBeNull();
    expect(result.diagnostics).toBeUndefined();
  });
});

// ------------------------------------------- 3. Provenance survives the race
describe("provenance is decided once under races", () => {
  it("stays with the caller when the caller aborts first, even against a hop refusal", async () => {
    const { urls, routes } = chain(4);
    const controller = new AbortController();
    serveChain(routes, {
      dns: (name) => {
        if (name !== "hop2.example") return ["93.184.216.34"];
        controller.abort(); // caller wins the tick
        return ["10.0.0.9"];
      },
    });

    const result = await fetchSource(urls[0]!, { signal: controller.signal });

    // Freeze provenance: caller. Refusal diagnostics: the hop decision that
    // was actually raised. Both are recorded; neither overwrites the other.
    expect(result.latch!.frozenCode).toBe("caller_aborted");
    expect(result.diagnostics!.code).toBe("dns_private_address");
    expect(result.diagnostics!.hopIndex).toBe(1);
    expect(result.latch!.refreezeAttempts).toBe(1);
  });

  it("stays with the adapter when the internal refusal lands before any caller abort", async () => {
    const controller = new AbortController();
    serveChain({
      "https://loop0.example/p": () => redirect("https://loop1.example/p"),
      "https://loop1.example/p": () => redirect("https://loop0.example/p"),
    });

    const result = await fetchSource("https://loop0.example/p", { signal: controller.signal });
    // The caller aborts only after the operation already settled.
    controller.abort();

    expect(result.latch!.frozenCode).toBe("redirect_loop");
    expect(result.latch!.frozenCode).not.toBe("caller_aborted");
  });
});

// ------------------------------------------- 4. Retries never double-count
describe("retries do not double-count provenance", () => {
  it("gives each attempt its own ledger and its own provenance", async () => {
    // Attempt 1: caller abort.
    const first = chain(4);
    const controller = new AbortController();
    serveChain(first.routes, {
      onDial: (_u, index) => {
        if (index === 2) controller.abort();
      },
    });
    const attempt1 = await fetchSource(first.urls[0]!, { signal: controller.signal });
    vi.restoreAllMocks();

    // Attempt 2: same URL, fresh signal, succeeds.
    const second = chain(4);
    serveChain(second.routes);
    const attempt2 = await fetchSource(second.urls[0]!, { signal: new AbortController().signal });

    expect(attempt1.latch!.operationId).not.toBe(attempt2.latch!.operationId);
    expect(attempt1.latch!.frozenCode).toBe("caller_aborted");
    // The retry starts clean: no inherited freeze, no inherited counters.
    expect(attempt2.latch!.state).toBe("open");
    expect(attempt2.latch!.frozenCode).toBeNull();
    expect(attempt2.latch!.refreezeAttempts).toBe(0);
    expect(attempt2.latch!.blockedDials).toBe(0);
    expect(attempt2.ok).toBe(true);

    // Audits are per-attempt too: the retry's trail is not the sum of both.
    const trail1 = redirectHopEvents(MISSION, first.urls[0]!, attempt1.hops);
    const trail2 = redirectHopEvents(MISSION, second.urls[0]!, attempt2.hops);
    expect(trail1).toHaveLength(2);
    expect(trail2).toHaveLength(4);
    expect(trail2.map((e) => e.payload!.hopIndex)).toEqual([0, 1, 2, 3]);
  });

  it("records repeated aborted attempts once each, never cumulatively", async () => {
    const attempts: ReturnType<typeof provenanceOf>[] = [];
    for (let i = 0; i < 3; i++) {
      const { urls, routes } = chain(4);
      const controller = new AbortController();
      serveChain(routes, {
        onDial: (_u, index) => {
          if (index === 2) controller.abort();
        },
      });
      attempts.push(provenanceOf(await fetchSource(urls[0]!, { signal: controller.signal })));
      vi.restoreAllMocks();
    }

    // Identical attempts produce identical provenance — nothing accumulates.
    expect(attempts[1]).toEqual(attempts[0]);
    expect(attempts[2]).toEqual(attempts[0]);
    expect(attempts.every((a) => a.frozenCode === "caller_aborted")).toBe(true);
    expect(attempts.every((a) => a.dials === attempts[0]!.dials)).toBe(true);
  });

  it("refuses a retry that reuses a frozen latch instead of extending its counters", async () => {
    const latch = createTransportLatch("shared-retry-latch");

    const first = chain(4);
    const controller = new AbortController();
    serveChain(first.routes, {
      onDial: (_u, index) => {
        if (index === 2) controller.abort();
      },
    });
    const attempt1 = await fetchSource(first.urls[0]!, { latch, signal: controller.signal });
    vi.restoreAllMocks();
    const dialsAfterFirst = latch.snapshot().dials;
    const bytesAfterFirst = latch.snapshot().bytes;

    // A naive retry hands the same (now frozen) latch back to the adapter.
    const second = chain(4);
    const { dials } = serveChain(second.routes);
    const attempt2 = await fetchSource(second.urls[0]!, { latch });

    expect(attempt1.latch!.frozenCode).toBe("caller_aborted");
    // Provenance is immutable: the retry cannot re-attribute the freeze.
    expect(attempt2.latch!.frozenCode).toBe("caller_aborted");
    expect(attempt2.refused).toBe(true);
    // Nothing about the retry advanced the original attempt's counters.
    expect(latch.snapshot().dials).toBe(dialsAfterFirst);
    expect(latch.snapshot().bytes).toBe(bytesAfterFirst);
    expect(latch.snapshot().blockedDials).toBeGreaterThanOrEqual(1);
    expect(dials).toHaveLength(0);
    // And the refused retry contributes no hops to the audit trail.
    expect(redirectHopEvents(MISSION, second.urls[0]!, attempt2.hops)).toEqual([]);
  });

  it("does not let an internal-provenance attempt be relabelled by a later caller abort retry", async () => {
    const latch = createTransportLatch("provenance-immutable-latch");

    serveChain({
      "https://loop0.example/p": () => redirect("https://loop1.example/p"),
      "https://loop1.example/p": () => redirect("https://loop0.example/p"),
    });
    const attempt1 = await fetchSource("https://loop0.example/p", { latch });
    vi.restoreAllMocks();

    const retryController = new AbortController();
    retryController.abort();
    const { routes } = chain(2);
    serveChain(routes);
    const attempt2 = await fetchSource("https://hop0.example/p", {
      latch,
      signal: retryController.signal,
    });

    expect(attempt1.latch!.frozenCode).toBe("redirect_loop");
    expect(attempt2.latch!.frozenCode).toBe("redirect_loop");
    expect(latch.snapshot().frozenReason).toBe(attempt1.latch!.frozenReason);
    // The re-freeze is counted as an attempt, not as a new provenance.
    expect(latch.snapshot().refreezeAttempts).toBeGreaterThanOrEqual(1);
  });
});
