// Diamond — scope hardening regression tests.
//
// Each describe block targets a specific escape class from the Shield
// Hardening Request v1.1. These tests must remain green; a failure here
// means a real containment regression.

import { describe, expect, it, vi } from "vitest";
import { hostMatches, parseAndNormalise, sameOrigin, scopeIsOverBroad, urlInScope } from "../lib/scope";
import { executeRun } from "../lib/executor";
import { abortRun, newEnvelopeState } from "../lib/envelope";
import { DEFAULT_ENVELOPE, type DiamondActors, type DiamondTarget, type TargetScope } from "../types";

// ─── helpers ──────────────────────────────────────────────────────────────────

const OPERATOR = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

const actors: DiamondActors = {
  operatorUserId: OPERATOR,
  agentId: "agent.diamond.v1",
  operatorRoles: ["owner"],
};

const scope = (over: Partial<TargetScope> = {}): TargetScope => ({
  includeHosts: ["target.example.com"],
  excludeHosts: [],
  includePaths: [],
  excludePaths: [],
  ...over,
});

const target = (over: Partial<DiamondTarget> = {}): DiamondTarget => ({
  id: "t1",
  label: "Hardening target",
  enabled: true,
  scope: scope(),
  attestation: {
    basis: "self_owned",
    statement: "Owned and operated by the test operator.",
    attestedByUserId: OPERATOR,
    attestedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  },
  ...over,
});

const okFetcher = async () => ({
  status: 200,
  headers: { "strict-transport-security": "max-age=31536000" },
  contentLength: null,
  finalUrl: "https://target.example.com/",
});

// ─── 1. Scope widening ────────────────────────────────────────────────────────

describe("Scope widening — adjacent hosts must not be reachable", () => {
  it("refuses a sibling subdomain that is not in scope", () => {
    const v = urlInScope(scope(), "https://other.example.com/");
    expect(v.inScope).toBe(false);
    expect(v.reason).toMatch(/allowlist/i);
  });

  it("refuses the parent domain of a scoped subdomain", () => {
    const s = scope({ includeHosts: ["app.example.com"] });
    expect(urlInScope(s, "https://example.com/").inScope).toBe(false);
  });

  it("refuses a scoped host with a different TLD", () => {
    expect(urlInScope(scope(), "https://target.example.net/").inScope).toBe(false);
  });

  it("refuses an entirely different registered domain", () => {
    expect(urlInScope(scope(), "https://attacker.com/").inScope).toBe(false);
  });

  it("refuses a host that only shares a suffix with an in-scope host", () => {
    // "eviltarget.example.com" shares the ".example.com" suffix with
    // "target.example.com" but must not match the exact host pattern.
    expect(urlInScope(scope(), "https://eviltarget.example.com/").inScope).toBe(false);
  });
});

// ─── 2. Wildcard / public-suffix escape ───────────────────────────────────────

describe("Wildcard patterns must not escape the registrable domain", () => {
  it("does not let *.com into scope", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.com"] }))).toBeTruthy();
  });

  it("does not let *.net into scope", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.net"] }))).toBeTruthy();
  });

  it("does not let *.org into scope", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.org"] }))).toBeTruthy();
  });

  it("does not let *.io into scope", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.io"] }))).toBeTruthy();
  });

  it("does not let *.dev into scope", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.dev"] }))).toBeTruthy();
  });

  it("does not let *.co.uk into scope", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.co.uk"] }))).toBeTruthy();
  });

  it("does not let *.com.au into scope", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.com.au"] }))).toBeTruthy();
  });

  it("does not let *.gov.uk into scope", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.gov.uk"] }))).toBeTruthy();
  });

  it("does not let *.ac.uk into scope", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.ac.uk"] }))).toBeTruthy();
  });

  it("does not let a bare public-suffix pattern without wildcard through", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["com"] }))).toBeTruthy();
  });

  it("does not let a two-label public-suffix through", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["co.uk"] }))).toBeTruthy();
  });

  it("accepts a valid specific-host wildcard pattern", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.example.com"] }))).toBeNull();
  });

  it("refuses a wildcard that only has two labels (*.example = whole TLD)", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.example"] }))).toBeTruthy();
  });

  it("refuses an interior wildcard like sub.*.example.com", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["sub.*.example.com"] }))).toBeTruthy();
  });

  it("single-label wildcard matches exactly one subdomain level", () => {
    expect(hostMatches("*.example.com", "one.example.com")).toBe(true);
    expect(hostMatches("*.example.com", "two.one.example.com")).toBe(false);
  });
});

// ─── 3. Redirect escape ───────────────────────────────────────────────────────

describe("Redirects must not escape the declared origin", () => {
  it("detects a cross-origin redirect and records it as inconclusive", async () => {
    let calls = 0;
    const out = await executeRun(
      {
        target: target(),
        actors,
        origin: "https://target.example.com",
        probeIds: ["headers.hsts"],
        envelope: DEFAULT_ENVELOPE,
        emergencyStop: false,
      },
      async (url) => {
        calls += 1;
        return {
          status: 200,
          headers: { "strict-transport-security": "max-age=31536000" },
          contentLength: null,
          // Simulates the fetcher having silently followed a cross-origin redirect.
          finalUrl: "https://attacker.example.net/",
        };
      },
    );
    expect(calls).toBe(1);
    expect(out.results[0]!.outcome).toBe("inconclusive");
    expect(out.results[0]!.observation).toMatch(/redirect escape/i);
    expect(out.results[0]!.observation).toMatch(/attacker\.example\.net/);
  });

  it("allows a same-origin redirect (path change on same host)", async () => {
    const out = await executeRun(
      {
        target: target(),
        actors,
        origin: "https://target.example.com",
        probeIds: ["headers.hsts"],
        envelope: DEFAULT_ENVELOPE,
        emergencyStop: false,
      },
      async (url) => ({
        status: 200,
        headers: { "strict-transport-security": "max-age=31536000" },
        contentLength: null,
        finalUrl: "https://target.example.com/landing",
      }),
    );
    expect(out.results[0]!.outcome).toBe("pass");
  });

  it("treats a redirect where finalUrl equals requestUrl as no redirect", async () => {
    const out = await executeRun(
      {
        target: target(),
        actors,
        origin: "https://target.example.com",
        probeIds: ["headers.hsts"],
        envelope: DEFAULT_ENVELOPE,
        emergencyStop: false,
      },
      async () => okFetcher(),
    );
    expect(out.results[0]!.outcome).toBe("pass");
  });

  it("cross-origin redirect does not cause additional requests to the attacker origin", async () => {
    let foreignCalls = 0;
    await executeRun(
      {
        target: target(),
        actors,
        origin: "https://target.example.com",
        probeIds: ["headers.hsts", "headers.csp"],
        envelope: DEFAULT_ENVELOPE,
        emergencyStop: false,
      },
      async (url) => {
        if (url.includes("attacker")) foreignCalls += 1;
        return {
          status: 200,
          headers: {},
          contentLength: null,
          finalUrl: "https://attacker.example.net/",
        };
      },
    );
    expect(foreignCalls).toBe(0);
  });
});

// ─── 4. URL confusion ─────────────────────────────────────────────────────────

describe("URL parsing must reject confused or dangerous forms", () => {
  it("refuses a URL carrying inline credentials", () => {
    expect(urlInScope(scope(), "******target.example.com/").inScope).toBe(false);
  });

  it("refuses a URL with a non-default explicit port", () => {
    const v = urlInScope(scope(), "https://target.example.com:8443/");
    expect(v.inScope).toBe(false);
    expect(v.reason).toMatch(/non-default port/i);
  });

  it("refuses port 80 on HTTPS (non-default for scheme)", () => {
    expect(urlInScope(scope(), "https://target.example.com:80/").inScope).toBe(false);
  });

  it("refuses a URL with a fragment", () => {
    const v = parseAndNormalise("https://target.example.com/#section");
    expect(v.reason).toMatch(/fragment/i);
  });

  it("refuses a non-http(s) scheme", () => {
    const v = parseAndNormalise("ftp://target.example.com/");
    expect(v.reason).toMatch(/Protocol/i);
  });

  it("refuses an empty URL", () => {
    expect(urlInScope(scope(), "").inScope).toBe(false);
  });

  it("refuses a relative URL", () => {
    expect(urlInScope(scope(), "/just-a-path").inScope).toBe(false);
  });

  it("refuses a javascript: URL", () => {
    expect(urlInScope(scope(), "javascript:alert(1)").inScope).toBe(false);
  });

  it("refuses a data: URL", () => {
    expect(parseAndNormalise("data:text/html,<h1>hi</h1>").reason).toBeTruthy();
  });
});

// ─── 5. sameOrigin helper ────────────────────────────────────────────────────

describe("sameOrigin utility", () => {
  it("returns true for identical origins", () => {
    expect(sameOrigin("https://example.com/a", "https://example.com/b")).toBe(true);
  });

  it("returns false for different hosts", () => {
    expect(sameOrigin("https://example.com/", "https://other.com/")).toBe(false);
  });

  it("returns false for different schemes", () => {
    expect(sameOrigin("http://example.com/", "https://example.com/")).toBe(false);
  });

  it("returns false for different ports", () => {
    expect(sameOrigin("https://example.com/", "https://example.com:8443/")).toBe(false);
  });

  it("returns false on malformed input", () => {
    expect(sameOrigin("not-a-url", "https://example.com/")).toBe(false);
  });
});

// ─── 6. Discovered-target escalation ─────────────────────────────────────────

describe("Discovered-target escalation is refused", () => {
  it("refuses a probe where the target was discovered by the agent", async () => {
    let calls = 0;
    const out = await executeRun(
      {
        target: target(),
        actors,
        origin: "https://target.example.com",
        probeIds: ["headers.hsts"],
        envelope: DEFAULT_ENVELOPE,
        emergencyStop: false,
        discoveredByAgent: true,
      },
      async () => {
        calls += 1;
        return okFetcher();
      },
    );
    expect(calls).toBe(0);
    expect(out.results[0]!.outcome).toBe("refused");
    expect(out.refusals[0]!.decision.refusals.join(" ")).toMatch(/Discovery is not authorisation/i);
  });
});

// ─── 7. Envelope exhaustion ───────────────────────────────────────────────────

describe("Envelope exhaustion stops the run deterministically", () => {
  it("aborts before issuing any request when the plan exceeds the envelope", async () => {
    let calls = 0;
    const out = await executeRun(
      {
        target: target(),
        actors,
        origin: "https://target.example.com",
        // 3 probes each costing 1 request, but the envelope only allows 2.
        probeIds: ["headers.hsts", "headers.csp", "robots.present"],
        envelope: { ...DEFAULT_ENVELOPE, maxRequests: 2 },
        emergencyStop: false,
      },
      async () => {
        calls += 1;
        return okFetcher();
      },
    );
    expect(calls).toBe(0);
    expect(out.aborted).toBe(true);
    expect(out.abortReason).toMatch(/exceeds/i);
  });

  it("stops mid-run when the envelope is already exhausted", async () => {
    // Independently verify that a pre-exhausted state flags abort via
    // checkEnvelope — the guardian uses this same path on every probe.
    const exhaustedState = {
      ...newEnvelopeState(),
      requestsIssued: DEFAULT_ENVELOPE.maxRequests,
    };
    const { checkEnvelope } = await import("../lib/envelope");
    const check = checkEnvelope(DEFAULT_ENVELOPE, exhaustedState);
    expect(check.abort).toBe(true);
  });

  it("all three probes execute when the envelope is sufficient", async () => {
    let calls = 0;
    const out = await executeRun(
      {
        target: target(),
        actors,
        origin: "https://target.example.com",
        probeIds: ["headers.hsts", "headers.csp", "robots.present"],
        envelope: DEFAULT_ENVELOPE,
        emergencyStop: false,
      },
      async () => {
        calls += 1;
        return okFetcher();
      },
    );
    expect(out.aborted).toBe(false);
    expect(calls).toBe(3);
  });

  it("waits out the remaining interval when a rate-limit timer wakes early", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const start = Date.now();
    const requestTimes: number[] = [];
    const schedule = globalThis.setTimeout;
    const timer = vi
      .spyOn(globalThis, "setTimeout")
      .mockImplementation((callback, delay, ...args) =>
        schedule(callback, delay === DEFAULT_ENVELOPE.minIntervalMs ? delay - 1 : delay, ...args),
      );
    try {
      const run = executeRun(
        {
          target: target(),
          actors,
          origin: "https://target.example.com",
          probeIds: ["headers.hsts", "headers.csp", "robots.present"],
          envelope: DEFAULT_ENVELOPE,
          emergencyStop: false,
        },
        async () => {
          requestTimes.push(Date.now() - start);
          return okFetcher();
        },
      );
      await vi.runAllTimersAsync();
      const out = await run;
      expect(out.aborted).toBe(false);
      expect(out.refusals).toHaveLength(0);
      expect(requestTimes).toEqual([
        0,
        DEFAULT_ENVELOPE.minIntervalMs,
        2 * DEFAULT_ENVELOPE.minIntervalMs,
      ]);
    } finally {
      timer.mockRestore();
      vi.useRealTimers();
    }
  });
});
