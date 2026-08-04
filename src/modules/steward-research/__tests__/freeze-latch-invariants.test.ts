// The freeze latch, tested as a runtime device rather than a test instrument.
//
// Two claims are under test:
//   1. The latch cannot be re-enabled. There is no thaw API, a second freeze
//      cannot replace the reason, and every post-freeze dial is refused with
//      the original refusal identity.
//   2. Byte and frame counters never advance after abortion. The ledger,
//      derived counters and the audit all agree, at every chain depth and
//      under concurrency.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";
import { RetrievalRefusedError } from "@/modules/steward-research/lib/fetch-adapter-errors";
import {
  clearLatchTrace,
  createTransportLatch,
  LatchInvariantViolation,
  readLatchTrace,
  setLatchDebugSink,
  type LatchLogEntry,
} from "@/modules/steward-research/lib/transport-latch";

afterEach(() => {
  vi.restoreAllMocks();
  clearLatchTrace();
});

const OK_BODY = "<html><title>Report</title></html>";

function refusalOf(reason = "Refused: private host.", code = "private_host") {
  return new RetrievalRefusedError(
    reason,
    "https://vault.internal/keys",
    code as never,
    "redirect_admission",
  );
}

interface Route {
  location?: string;
  status?: number;
  body?: string;
}

function stubWire(routes: Record<string, Route>, dns: (n: string) => string[] = () => ["93.184.216.34"]) {
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      return Promise.resolve(
        new Response(
          JSON.stringify(
            addresses.length ? { Answer: addresses.map((data) => ({ type: 1, data })) } : {},
          ),
          { status: 200 },
        ),
      );
    }
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    const status = route.status ?? (route.location ? 302 : 200);
    const headers: Record<string, string> = { "content-type": "text/html" };
    if (route.location) headers["location"] = route.location;
    return Promise.resolve(
      new Response(route.body ?? (route.location ? "<html>redirecting</html>" : OK_BODY), {
        status,
        headers,
      }),
    );
  });
}

function chain(hops: string[], last: Route): Record<string, Route> {
  const routes: Record<string, Route> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? { location: next } : last;
  });
  return routes;
}

// ------------------------------------------------- 1. the latch in isolation
describe("the latch is a one-way device", () => {
  it("exposes no thaw, reopen, reset or unfreeze method", () => {
    const latch = createTransportLatch("unit-1");
    const surface = new Set([
      ...Object.getOwnPropertyNames(Object.getPrototypeOf(latch)),
      ...Object.keys(latch),
    ]);
    for (const forbidden of ["thaw", "reopen", "reset", "unfreeze", "open", "clear"]) {
      expect(surface.has(forbidden), `latch exposes ${forbidden}`).toBe(false);
    }
  });

  it("stays frozen and keeps the original reason across repeated freezes", () => {
    const latch = createTransportLatch("unit-2");
    const first = refusalOf("Refused: first reason.");
    latch.freeze(first);
    latch.freeze(refusalOf("Refused: second reason.", "redirect_loop"));
    latch.freeze(first); // exact duplicate

    const snap = latch.snapshot();
    expect(snap.state).toBe("frozen");
    expect(snap.frozenReason).toBe("Refused: first reason.");
    expect(snap.frozenCode).toBe("private_host");
    expect(snap.refreezeAttempts).toBe(2);
    // Only the reason-changing attempt is a violation; a duplicate is benign.
    expect(snap.violations.filter((v) => v.invariant === "reason_immutable")).toHaveLength(1);
    expect(latch.cause).toBe(first);
  });

  it("refuses every counter mutation after the freeze", () => {
    const latch = createTransportLatch("unit-3");
    latch.record("request_headers", 120, "https://a.example/x");
    latch.record("response_body", 4_096, "https://a.example/x");
    const before = latch.snapshot();
    latch.freeze(refusalOf());

    for (const kind of ["request_body", "response_headers", "trailers"] as const) {
      expect(() => latch.record(kind, 1_024)).toThrow(LatchInvariantViolation);
    }
    const after = latch.snapshot();
    expect(after.bytes).toBe(before.bytes);
    expect(after.frames).toBe(before.frames);
    expect(after.seq).toBe(before.seq);
    expect(after.blockedMutations).toBe(3);
    expect(after.frozenAtSeq).toBe(before.seq);
  });

  it("refuses a post-freeze dial with the original refusal, not a latch error", () => {
    const latch = createTransportLatch("unit-4");
    const cause = refusalOf();
    latch.freeze(cause);

    let thrown: unknown;
    try {
      latch.assertDialable("https://a.example/again");
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBe(cause);
    expect(isRetrievalRefusal(thrown)).toBe(true);
    expect(latch.snapshot().blockedDials).toBe(1);
    expect(latch.snapshot().dials).toBe(0);
  });

  it("rejects nonsensical byte counts before they reach the ledger", () => {
    const latch = createTransportLatch("unit-5");
    expect(() => latch.record("response_body", -1)).toThrow(LatchInvariantViolation);
    expect(() => latch.record("response_body", Number.NaN)).toThrow(LatchInvariantViolation);
    expect(latch.snapshot().bytes).toBe(0);
    expect(latch.snapshot().frames).toBe(0);
  });

  it("audits clean when nothing was recorded after the freeze", () => {
    const latch = createTransportLatch("unit-6");
    latch.record("request_headers", 80);
    latch.record("response_headers", 200);
    latch.freeze(refusalOf());
    expect(latch.audit()).toEqual([]);
    expect(() => latch.assertInvariants()).not.toThrow();
  });

  it("keeps a strictly increasing, gapless ledger", () => {
    const latch = createTransportLatch("unit-7");
    for (let i = 0; i < 20; i++) latch.record("response_body", i);
    expect(latch.ledger.map((e) => e.seq)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
    expect(latch.snapshot().bytes).toBe(190);
    expect(latch.audit()).toEqual([]);
  });

  it("returns frozen snapshots that cannot be mutated by a caller", () => {
    const latch = createTransportLatch("unit-8");
    latch.record("response_body", 10);
    const snap = latch.snapshot();
    expect(Object.isFrozen(snap)).toBe(true);
    expect(() => {
      (snap as { bytes: number }).bytes = 9_999;
    }).toThrow();
    expect(latch.snapshot().bytes).toBe(10);
  });
});

// ------------------------------------------------------- 2. debug logging
describe("latch debug logging", () => {
  it("traces the lifecycle and records the freeze reason", () => {
    const entries: LatchLogEntry[] = [];
    const dispose = setLatchDebugSink((e) => entries.push(e));
    try {
      const latch = createTransportLatch("trace-1");
      latch.assertDialable("https://a.example/x");
      latch.record("response_headers", 64, "https://a.example/x");
      latch.freeze(refusalOf("Refused: loop.", "redirect_loop"));
      expect(() => latch.record("response_body", 1)).toThrow();
      try {
        latch.assertDialable("https://a.example/x");
      } catch {
        /* expected */
      }
    } finally {
      dispose();
    }

    const events = entries.map((e) => e.event);
    expect(events).toContain("opened");
    expect(events).toContain("dial");
    expect(events).toContain("freeze");
    expect(events).toContain("blocked_frame");
    expect(events).toContain("blocked_dial");
    expect(events).toContain("violation");
    const freeze = entries.find((e) => e.event === "freeze")!;
    expect(freeze.detail).toContain("Refused: loop.");
    // Counters in the trace never advance after the freeze entry.
    const at = entries.indexOf(freeze);
    const frozenBytes = freeze.snapshot.bytes;
    for (const later of entries.slice(at + 1)) {
      expect(later.snapshot.bytes).toBe(frozenBytes);
      expect(later.snapshot.state).toBe("frozen");
    }
  });

  it("retains a readable trace per operation and survives a broken sink", () => {
    const dispose = setLatchDebugSink(() => {
      throw new Error("sink exploded");
    });
    try {
      const latch = createTransportLatch("trace-2");
      expect(() => latch.record("response_body", 5)).not.toThrow();
    } finally {
      dispose();
    }
    const mine = readLatchTrace("trace-2");
    expect(mine.length).toBeGreaterThanOrEqual(2);
    expect(mine.every((e) => e.operationId === "trace-2")).toBe(true);
  });

  it("logs violations to the error channel even with debug off", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const latch = createTransportLatch("trace-3");
    latch.freeze(refusalOf());
    expect(() => latch.record("response_body", 1)).toThrow();
    expect(spy).toHaveBeenCalled();
    expect(String(spy.mock.calls[0]?.[0])).toContain("no_counter_advance_after_freeze");
  });
});

// ------------------------------------------- 3. the latch during retrievals
describe("the adapter's latch after a real refusal", () => {
  const causes: Array<{ name: string; target: string; dns?: (n: string) => string[] }> = [
    { name: "private IP", target: "https://10.0.0.5/admin" },
    { name: "internal name", target: "https://vault.internal/keys" },
    { name: "downgrade", target: "http://plain.example/x" },
    {
      name: "DNS rebind",
      target: "https://rebind.example/x",
      dns: (n) => (n.startsWith("rebind") ? ["10.1.2.3"] : ["93.184.216.34"]),
    },
  ];

  for (const cause of causes) {
    for (const depth of [1, 2, 3]) {
      it(`freezes at depth ${depth} on a ${cause.name} and advances no counter afterwards`, async () => {
        const hops = Array.from({ length: depth }, (_, i) => `https://h${i}.example/x`);
        stubWire(
          { ...chain(hops, { location: cause.target }), [cause.target]: { body: "NEVER" } },
          cause.dns,
        );
        const latch = createTransportLatch(`live-${cause.name}-${depth}`);

        const result = await fetchSource(hops[0]!, { latch });

        expect(result.refused).toBe(true);
        const snap = result.latch!;
        expect(snap.state).toBe("frozen");
        expect(snap.frozenReason).toBe(result.error);
        expect(snap.dials).toBe(depth);
        expect(snap.violations).toEqual([]);
        // Nothing in the ledger sits past the freeze point.
        expect(latch.ledger.every((e) => e.seq <= snap.frozenAtSeq!)).toBe(true);
        // The refused target never appears in the ledger at all.
        expect(latch.ledger.some((e) => e.url === cause.target)).toBe(false);
        // No body bytes were ever accounted: the chain never reached one.
        expect(latch.ledger.some((e) => e.kind === "response_body")).toBe(false);
        expect(() => latch.assertInvariants()).not.toThrow();
      });
    }
  }

  it("cannot be re-enabled by a second retrieval on the same latch", async () => {
    stubWire({
      "https://h0.example/x": { location: "https://vault.internal/keys" },
      "https://vault.internal/keys": { body: "NEVER" },
      "https://clean.example/doc": { body: OK_BODY },
    });
    const latch = createTransportLatch("reuse-1");

    const first = await fetchSource("https://h0.example/x", { latch });
    expect(first.refused).toBe(true);
    const frozen = latch.snapshot();

    // A caller reusing a frozen latch gets the original refusal back, and the
    // clean URL is never dialled.
    const second = await fetchSource("https://clean.example/doc", { latch });
    expect(second.ok).toBe(false);
    expect(second.error).toBe(first.error);
    expect(second.latch!.frozenReason).toBe(frozen.frozenReason);
    expect(second.latch!.bytes).toBe(frozen.bytes);
    expect(second.latch!.frames).toBe(frozen.frames);
    expect(second.latch!.dials).toBe(frozen.dials);
    expect(second.latch!.blockedDials).toBeGreaterThan(0);
  });

  it("freezes on an exhausted hop budget with the counters pinned", async () => {
    const hops = Array.from({ length: MAX_REDIRECTS + 3 }, (_, i) => `https://b${i}.example/x`);
    stubWire(chain(hops, { body: OK_BODY }));
    const latch = createTransportLatch("budget-1");

    const result = await fetchSource(hops[0]!, { latch });

    expect(result.refused).toBe(true);
    expect(result.latch!.dials).toBe(MAX_REDIRECTS + 1);
    expect(result.latch!.state).toBe("frozen");
    expect(result.latch!.violations).toEqual([]);
  });

  it("keeps concurrent operations' latches independent", async () => {
    stubWire({
      "https://c0.example/x": { location: "https://vault.internal/a" },
      "https://c1.example/x": { location: "https://10.0.0.1/b" },
      "https://c2.example/x": { body: OK_BODY },
      "https://vault.internal/a": { body: "NEVER" },
      "https://10.0.0.1/b": { body: "NEVER" },
    });
    const latches = [0, 1, 2].map((i) => createTransportLatch(`conc-${i}`));

    const results = await Promise.all(
      latches.map((latch, i) => fetchSource(`https://c${i}.example/x`, { latch })),
    );

    expect(results[0]!.refused).toBe(true);
    expect(results[1]!.refused).toBe(true);
    expect(results[2]!.ok).toBe(true);
    expect(latches[0]!.frozen).toBe(true);
    expect(latches[1]!.frozen).toBe(true);
    // The clean operation's latch is untouched by its neighbours' refusals.
    expect(latches[2]!.frozen).toBe(false);
    expect(latches[2]!.snapshot().bytes).toBeGreaterThan(0);
    for (const latch of latches) expect(latch.audit()).toEqual([]);
  });

  it("accounts a clean retrieval and leaves the latch open", async () => {
    stubWire(chain(["https://a0.example/x", "https://final.example/doc"], { body: OK_BODY }));
    const latch = createTransportLatch("clean-1");

    const result = await fetchSource("https://a0.example/x", { latch });

    expect(result.ok).toBe(true);
    const snap = result.latch!;
    expect(snap.state).toBe("open");
    expect(snap.dials).toBe(2);
    expect(snap.blockedDials).toBe(0);
    expect(snap.blockedMutations).toBe(0);
    expect(latch.ledger.some((e) => e.kind === "response_body")).toBe(true);
    expect(snap.bytes).toBeGreaterThanOrEqual(OK_BODY.length);
    expect(snap.violations).toEqual([]);
  });

  it("creates its own latch when the caller supplies none", async () => {
    stubWire({
      "https://h0.example/x": { location: "https://10.0.0.9/x" },
      "https://10.0.0.9/x": { body: "NEVER" },
    });
    const result = await fetchSource("https://h0.example/x");
    expect(result.latch?.state).toBe("frozen");
    expect(result.latch?.frozenReason).toBe(result.error);
    expect(result.latch?.violations).toEqual([]);
  });
});
