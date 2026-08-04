// Steward Research — the caller's view of a mid-redirect abortion.
//
// Earlier suites proved the wire stays silent after refusal. This suite asserts
// the other half of the contract: what the *caller* is handed back, and what
// happens to internal write attempts that arrive afterwards.
//
// Two claims:
//   1. The refusal surfaces as one correct, fully-populated result — never a
//      thrown exception, never a partial success, never a lossy string. The
//      returned diagnostics, the hop audit trail and the abort reason all agree.
//   2. Every internal write attempt made after the abortion fails the same way,
//      with the same refusal identity, and leaves the transport state byte- and
//      header-identical to its value at freeze time.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  refusalDedupKey,
  RetrievalRefusedError,
  MAX_REDIRECTS,
  type FetchResult,
  type RefusalCode,
  type RefusalStage,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface WireFrame {
  url: string;
  headerCount: number;
  bodyBytes: number;
}

interface RejectedAttempt {
  url: string;
  reason: unknown;
}

interface LatchingWire {
  frames: WireFrame[];
  /** Attempts refused because the latch was already tripped. */
  rejected: RejectedAttempt[];
  signals: AbortSignal[];
  frozen: boolean;
  frozenAt: { frames: number; headers: number; bytes: number } | null;
  totalHeaders: () => number;
  totalBytes: () => number;
  /** Replay an internal write attempt against the (frozen) transport. */
  attempt: (url: string, init?: RequestInit) => Promise<unknown>;
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

function headerCountOf(init?: RequestInit): number {
  if (!init?.headers) return 0;
  return Array.from(new Headers(init.headers as HeadersInit).keys()).length;
}

function bodyBytesOf(init?: RequestInit): number {
  const body = init?.body;
  if (body === undefined || body === null) return 0;
  if (typeof body === "string") return new TextEncoder().encode(body).length;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  return 1;
}

function latchingWire(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): LatchingWire {
  const wire: LatchingWire = {
    frames: [],
    rejected: [],
    signals: [],
    frozen: false,
    frozenAt: null,
    totalHeaders: () => wire.frames.reduce((n, f) => n + f.headerCount, 0),
    totalBytes: () => wire.frames.reduce((n, f) => n + f.bodyBytes, 0),
    attempt: async (url, init) => {
      const signal = wire.signals.find((s) => s.aborted) ?? undefined;
      return (globalThis.fetch as typeof fetch)(url, { ...init, signal });
    },
  };

  const trip = () => {
    if (wire.frozen) return;
    wire.frozen = true;
    wire.frozenAt = {
      frames: wire.frames.length,
      headers: wire.totalHeaders(),
      bytes: wire.totalBytes(),
    };
  };

  const watched = new Set<AbortSignal>();

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) {
      wire.signals.push(signal);
      if (!watched.has(signal)) {
        watched.add(signal);
        signal.addEventListener("abort", trip, { once: true });
      }
    }
    if (signal?.aborted) trip();

    if (wire.frozen) {
      wire.rejected.push({ url, reason: signal?.reason ?? new Error("wire frozen") });
      return Promise.reject(signal?.reason ?? new Error("wire frozen"));
    }

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    wire.frames.push({ url, headerCount: headerCountOf(init), bodyBytes: bodyBytesOf(init) });
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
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

/** Snapshot of everything the transport has admitted. */
function stateOf(wire: LatchingWire) {
  return {
    frames: wire.frames.length,
    headers: wire.totalHeaders(),
    bytes: wire.totalBytes(),
    urls: wire.frames.map((f) => f.url).join("|"),
  };
}

/** The result carries a complete, self-consistent refusal record. */
function expectRefusalResult(
  result: FetchResult,
  expected: { code: RefusalCode; stage: RefusalStage; url?: string },
) {
  // A refusal is a returned value, never a thrown exception.
  expect(result.refused).toBe(true);
  expect(result.ok).toBe(false);
  // Nothing is handed back that could be mistaken for evidence.
  expect(result.status).toBeNull();
  expect(result.text).toBeNull();
  expect(result.hash).toBeNull();
  expect(result.bytes).toBe(0);
  expect(result.finalUrl).toBeNull();

  const d = result.diagnostics;
  expect(d).toBeDefined();
  expect(d!.code).toBe(expected.code);
  expect(d!.stage).toBe(expected.stage);
  // The prose the caller sees is exactly the diagnostics reason — no lossy
  // reformatting between the two surfaces.
  expect(result.error).toBe(d!.reason);
  expect(d!.reason.length).toBeGreaterThan(0);
  if (expected.url) expect(d!.url).toBe(expected.url);
  expect(d!.dedupKey).toBe(refusalDedupKey(d!.code, d!.stage, d!.url));
  return d!;
}

/** Every rejection the frozen wire produced is the one refusal, unchanged. */
function expectUniformRejections(wire: LatchingWire, diagnostics: { dedupKey: string }) {
  expect(wire.rejected.length).toBeGreaterThan(0);
  for (const attempt of wire.rejected) {
    expect(isRetrievalRefusal(attempt.reason)).toBe(true);
    const err = attempt.reason as RetrievalRefusedError;
    expect(err.diagnostics.dedupKey).toBe(diagnostics.dedupKey);
  }
}

// ---------------------------------- 1. The caller's error is correct
describe("mid-redirect abortion returns the correct error to the caller", () => {
  const cases: Array<{
    name: string;
    target: string;
    code: RefusalCode;
    stage: RefusalStage;
    dns?: (name: string) => string[];
  }> = [
    {
      name: "private IP redirect target",
      target: "https://10.0.0.5/admin",
      code: "private_host",
      stage: "redirect_resolution",
    },
    {
      name: "internal hostname redirect target",
      target: "https://vault.internal/keys",
      code: "private_host",
      stage: "redirect_resolution",
    },
    {
      name: "protocol downgrade",
      target: "http://plain.example/x",
      code: "redirect_downgrade",
      stage: "redirect_resolution",
    },
    {
      name: "non-HTTP scheme",
      target: "file:///etc/passwd",
      code: "unsupported_scheme",
      stage: "redirect_resolution",
    },
    {
      name: "DNS rebind to a private address",
      target: "https://rebind.example/x",
      code: "dns_private_address",
      stage: "dns_resolution",
      dns: (name) => (name.startsWith("rebind") ? ["10.1.2.3"] : ["93.184.216.34"]),
    },
  ];

  for (const c of cases) {
    it(`reports ${c.code} for a ${c.name} refused mid-chain`, async () => {
      const admitted = ["https://a0.example/x", "https://a1.example/x"];
      const wire = latchingWire(
        {
          ...chainRoutes(admitted, () => redirect(c.target)),
          [c.target]: () => ok("SHOULD NEVER BE SERVED"),
        },
        c.dns ?? (() => ["93.184.216.34"]),
      );

      const result = await fetchSource(admitted[0]!);
      const d = expectRefusalResult(result, { code: c.code, stage: c.stage });

      // The refusal is attributed to the hop that produced the redirect.
      expect(d.hopIndex).toBe(admitted.length - 1);
      expect(d.chainDepth).toBe(admitted.length - 1);

      // The audit trail ends on a refused hop naming the same reason.
      const last = result.hops.at(-1)!;
      expect(last.outcome).toBe("refused");
      expect(last.reason).toBe(d.reason);
      expect(result.hops.filter((h) => h.outcome === "followed")).toHaveLength(
        admitted.length - 1,
      );

      // The abort reason on the wire is the same refusal, not a generic abort.
      const aborted = wire.signals.find((s) => s.aborted)!;
      expect(isRetrievalRefusal(aborted.reason)).toBe(true);
      expect((aborted.reason as RetrievalRefusedError).diagnostics.dedupKey).toBe(d.dedupKey);
      expect(wire.frames.map((f) => f.url)).toEqual(admitted);
    });
  }

  it("reports redirect_loop with the position of the repeating hop", async () => {
    const a = "https://loop.example/a";
    const b = "https://loop.example/b";
    latchingWire({ [a]: () => redirect(b), [b]: () => redirect(a) }, () => ["93.184.216.34"]);

    const result = await fetchSource(a);
    const d = expectRefusalResult(result, { code: "redirect_loop", stage: "redirect_admission" });
    expect(d.hopIndex).toBe(1);
    expect(d.chainDepth).toBe(1);
  });

  it("reports redirect_limit once the hop budget is exhausted", async () => {
    const hops = Array.from({ length: MAX_REDIRECTS + 2 }, (_, i) => `https://h${i}.example/x`);
    latchingWire(chainRoutes(hops, () => ok()), () => ["93.184.216.34"]);

    const result = await fetchSource(hops[0]!);
    const d = expectRefusalResult(result, { code: "redirect_limit", stage: "redirect_admission" });
    expect(d.hopIndex).toBe(MAX_REDIRECTS);
    expect(d.chainDepth).toBe(MAX_REDIRECTS);
  });

  it("never throws to the caller — the refusal is always a returned value", async () => {
    latchingWire(
      {
        "https://a0.example/x": () => redirect("https://169.254.169.254/latest/meta-data"),
      },
      () => ["93.184.216.34"],
    );

    // Deliberately unguarded: any throw fails the test outright.
    const result = await fetchSource("https://a0.example/x");
    expect(result.refused).toBe(true);
    expect(result.error).toBeTruthy();
  });

  it("hands back one stable identity across repeated refusals of the same target", async () => {
    const run = async () => {
      const wire = latchingWire(
        {
          "https://a0.example/x": () => redirect("https://vault.internal/keys?t=" + Date.now()),
        },
        () => ["93.184.216.34"],
      );
      const result = await fetchSource("https://a0.example/x");
      vi.restoreAllMocks();
      return { result, wire };
    };

    const first = await run();
    const second = await run();

    // Query strings differ; the operational fact is one and the same.
    expect(first.result.diagnostics!.dedupKey).toBe(second.result.diagnostics!.dedupKey);
    expect(first.result.diagnostics!.code).toBe(second.result.diagnostics!.code);
  });
});

// ---------------------------------- 2. Internal writes fail uniformly
describe("internal write attempts after abortion fail without changing transport state", () => {
  async function refuseMidChain(dnsAnswer: (name: string) => string[] = () => ["93.184.216.34"]) {
    const admitted = ["https://a0.example/x", "https://a1.example/x", "https://a2.example/x"];
    const refused = "https://vault.internal/keys";
    const wire = latchingWire(
      {
        ...chainRoutes(admitted, () => redirect(refused)),
        [refused]: () => ok("SHOULD NEVER BE SERVED"),
      },
      dnsAnswer,
    );
    const result = await fetchSource(admitted[0]!);
    return { wire, result, admitted, refused };
  }

  it("rejects a replayed hop with the same refusal and pins the ledger", async () => {
    const { wire, result, refused } = await refuseMidChain();
    const d = expectRefusalResult(result, {
      code: "private_host",
      stage: "redirect_resolution",
    });

    const before = stateOf(wire);
    await expect(wire.attempt(refused)).rejects.toSatisfy(isRetrievalRefusal);
    expect(stateOf(wire)).toEqual(before);
    expectUniformRejections(wire, d);
  });

  it("fails identically for every shape of internal write", async () => {
    const { wire, result } = await refuseMidChain();
    const d = result.diagnostics!;
    const before = stateOf(wire);

    const attempts: Array<[string, RequestInit]> = [
      ["https://a0.example/x", {}],
      ["https://a1.example/x", { method: "POST", body: "x".repeat(64_000) }],
      ["https://vault.internal/keys", { headers: { "x-a": "1", "x-b": "2", "x-c": "3" } }],
      ["https://a3.example/x", { method: "PUT", body: new Uint8Array(4096) }],
      ["https://a4.example/x", { method: "POST", body: new ArrayBuffer(1024) }],
    ];

    const reasons: unknown[] = [];
    for (const [url, init] of attempts) {
      await wire.attempt(url, init).then(
        () => expect.unreachable("frozen wire admitted a write"),
        (err) => reasons.push(err),
      );
    }

    // Every failure is the same error type carrying the same identity.
    expect(reasons).toHaveLength(attempts.length);
    for (const reason of reasons) {
      expect(isRetrievalRefusal(reason)).toBe(true);
      const err = reason as RetrievalRefusedError;
      expect(err.name).toBe("RetrievalRefusedError");
      expect(err.diagnostics).toEqual(d);
    }
    // Not one byte or header moved.
    expect(stateOf(wire)).toEqual(before);
  });

  it("stays pinned under a concurrent burst of internal writes", async () => {
    const { wire, result } = await refuseMidChain();
    const before = stateOf(wire);

    const settled = await Promise.allSettled(
      Array.from({ length: 24 }, (_, i) =>
        wire.attempt(`https://burst${i}.example/x`, { method: "POST", body: "y".repeat(2048) }),
      ),
    );

    expect(settled.every((s) => s.status === "rejected")).toBe(true);
    for (const s of settled) {
      expect(isRetrievalRefusal((s as PromiseRejectedResult).reason)).toBe(true);
    }
    expect(stateOf(wire)).toEqual(before);
    expectUniformRejections(wire, result.diagnostics!);
  });

  it("keeps the same refusal identity for writes attempted long after abortion", async () => {
    const { wire, result } = await refuseMidChain();
    const before = stateOf(wire);

    await new Promise((resolve) => setTimeout(resolve, 20));
    await expect(wire.attempt("https://late.example/x")).rejects.toSatisfy(isRetrievalRefusal);
    await new Promise((resolve) => setTimeout(resolve, 20));
    await expect(
      wire.attempt("https://later.example/x", { method: "POST", body: "z" }),
    ).rejects.toSatisfy(isRetrievalRefusal);

    expect(stateOf(wire)).toEqual(before);
    expectUniformRejections(wire, result.diagnostics!);
  });

  it("a fresh operation to a safe host is unaffected by the earlier refusal", async () => {
    const { wire } = await refuseMidChain();
    const frozenState = stateOf(wire);
    vi.restoreAllMocks();

    latchingWire({ "https://clean.example/doc": () => ok() }, () => ["93.184.216.34"]);
    const fresh = await fetchSource("https://clean.example/doc");

    expect(fresh.refused).toBeUndefined();
    expect(fresh.ok).toBe(true);
    expect(fresh.diagnostics).toBeUndefined();
    // The frozen wire's ledger is untouched by the new operation.
    expect(stateOf(wire)).toEqual(frozenState);
  });

  it("does not admit writes to the refused target even when the caller retries the chain", async () => {
    const { wire, result, refused, admitted } = await refuseMidChain();
    const before = stateOf(wire);

    for (let i = 0; i < 3; i++) {
      await expect(wire.attempt(refused, { method: "GET" })).rejects.toSatisfy(isRetrievalRefusal);
      await expect(wire.attempt(admitted[0]!)).rejects.toSatisfy(isRetrievalRefusal);
    }

    expect(wire.frames.filter((f) => f.url === refused)).toEqual([]);
    expect(stateOf(wire)).toEqual(before);
    expectUniformRejections(wire, result.diagnostics!);
  });
});
