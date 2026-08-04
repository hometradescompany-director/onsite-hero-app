// Steward Research — concurrent abort isolation under stress.
//
// Single-operation proofs say a frozen retrieval writes nothing more. This
// suite asks the harder question: when dozens of retrievals run at once, each
// holding its own AbortController firing at a different moment (before the
// first dial, mid-chain, after completion, or never), does any of it leak
// sideways?
//
// Isolation is asserted on three independent ledgers:
//   dials   — every operation dials only its own hostnames, and stops exactly
//             where its own signal said to stop
//   bytes   — each operation's transport latch accounts only its own traffic
//   audit   — each operation's hop trail maps to its own events, in order,
//             with no hop from a neighbour appearing in it
//
// Each operation owns a private URL namespace (`op{i}.example`), which is what
// makes cross-talk detectable rather than merely improbable.
import { describe, it, expect, vi, afterEach } from "vitest";

import { fetchSource } from "@/modules/steward-research/lib/fetch-adapter.server";
import { createTransportLatch } from "@/modules/steward-research/lib/transport-latch";
import {
  redirectHopEvents,
  REDIRECT_FOLLOWED_EVENT,
} from "@/modules/steward-research/lib/redirect-audit";

afterEach(() => {
  vi.restoreAllMocks();
});

const redirect = (location: string, status = 302) =>
  new Response(null, { status, headers: { location } });

const ok = (op: number) =>
  new Response(`<html><title>Report ${op}</title></html>`, {
    status: 200,
    headers: { "content-type": "text/html" },
  });

/** Which operation a URL belongs to, by its private hostname namespace. */
function opOf(url: string): number | null {
  const match = /^https:\/\/op(\d+)-/.exec(url);
  return match ? Number(match[1]) : null;
}

interface OpPlan {
  op: number;
  /** Hop URLs, last one answers 200. */
  urls: string[];
  /** Dial index (within this operation) to abort at; null = never abort. */
  abortAt: number | null;
  /** Abort before the retrieval even starts. */
  abortUpFront: boolean;
  /** Delay, in microtask ticks, before the abort actually fires. */
  ticks: number;
}

function planFor(op: number, depth: number, abortAt: number | null, ticks = 0, abortUpFront = false): OpPlan {
  return {
    op,
    urls: Array.from({ length: depth + 1 }, (_, i) => `https://op${op}-hop${i}.example/r`),
    abortAt,
    abortUpFront,
    ticks,
  };
}

interface StressLedger {
  /** Every dial that reached the wire, in order, with its owning operation. */
  dials: { url: string; op: number | null }[];
  /** Dials refused because the issuing operation's signal had aborted. */
  refusedDials: { url: string; op: number | null }[];
  dialsFor: (op: number) => string[];
}

/**
 * One shared wire for every concurrent operation. A frame is refused only when
 * the signal it was issued under has aborted — exactly how a real transport
 * behaves, and the only way a leak between operations could show up.
 */
function stressWire(plans: OpPlan[], controllers: Map<number, AbortController>): StressLedger {
  const routes: Record<string, () => Response> = {};
  for (const plan of plans) {
    plan.urls.forEach((url, i) => {
      const next = plan.urls[i + 1];
      routes[url] = next ? () => redirect(next) : () => ok(plan.op);
    });
  }

  const perOpDialCount = new Map<number, number>();
  const ledger: StressLedger = {
    dials: [],
    refusedDials: [],
    dialsFor: (op) => ledger.dials.filter((d) => d.op === op).map((d) => d.url),
  };

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return new Response(JSON.stringify({}), { status: 200 });
    }

    const op = opOf(url);
    const signal = init?.signal ?? null;

    if (op !== null) {
      const index = perOpDialCount.get(op) ?? 0;
      perOpDialCount.set(op, index + 1);
      const plan = plans.find((p) => p.op === op);
      if (plan && plan.abortAt === index) {
        const controller = controllers.get(op)!;
        // Stagger the abort across a variable number of microtask ticks so no
        // two operations abort in the same phase of the event loop.
        for (let t = 0; t < plan.ticks; t++) await Promise.resolve();
        controller.abort();
      }
    }

    if (signal?.aborted) {
      ledger.refusedDials.push({ url, op });
      throw signal.reason ?? new Error("aborted");
    }

    ledger.dials.push({ url, op });
    const route = routes[url];
    return route ? route() : new Response("no route", { status: 404 });
  });

  return ledger;
}

interface RunOutcome {
  plan: OpPlan;
  result: Awaited<ReturnType<typeof fetchSource>>;
  events: ReturnType<typeof redirectHopEvents>;
}

async function runStress(plans: OpPlan[]): Promise<{ ledger: StressLedger; outcomes: RunOutcome[] }> {
  const controllers = new Map(plans.map((p) => [p.op, new AbortController()]));
  const ledger = stressWire(plans, controllers);

  const outcomes = await Promise.all(
    plans.map(async (plan) => {
      const controller = controllers.get(plan.op)!;
      if (plan.abortUpFront) controller.abort();
      const result = await fetchSource(plan.urls[0]!, {
        signal: controller.signal,
        latch: createTransportLatch(`op-${plan.op}`),
      });
      return { plan, result, events: redirectHopEvents(`mission-${plan.op}`, plan.urls[0]!, result.hops) };
    }),
  );

  return { ledger, outcomes };
}

/** A mixed fleet: clean runs, mid-chain aborts, pre-aborts, varied depths. */
function mixedFleet(count: number): OpPlan[] {
  return Array.from({ length: count }, (_, op) => {
    const depth = 2 + (op % 4);
    switch (op % 4) {
      case 0:
        return planFor(op, depth, null, 0); // never aborts
      case 1:
        return planFor(op, depth, 1, op % 3); // aborts mid-chain
      case 2:
        return planFor(op, depth, depth, (op + 1) % 3); // aborts on the last dial
      default:
        return planFor(op, depth, null, 0, true); // aborted before it starts
    }
  });
}

// ------------------------------------------------- 1. Dial isolation
describe("stress: dials never cross between concurrent operations", () => {
  it("keeps every dial inside its own operation's namespace", async () => {
    const plans = mixedFleet(24);
    const { ledger, outcomes } = await runStress(plans);

    expect(ledger.dials.every((d) => d.op !== null)).toBe(true);
    for (const { plan } of outcomes) {
      for (const url of ledger.dialsFor(plan.op)) {
        expect(plan.urls).toContain(url);
      }
    }
  });

  it("stops each aborted operation at its own cut, leaving neighbours whole", async () => {
    const plans = mixedFleet(24);
    const { ledger, outcomes } = await runStress(plans);

    for (const { plan, result } of outcomes) {
      const dialled = ledger.dialsFor(plan.op);
      if (plan.abortUpFront) {
        expect(dialled).toEqual([]);
        expect(result.refused).toBe(true);
      } else if (plan.abortAt === null) {
        expect(dialled).toEqual(plan.urls);
        expect(result.ok).toBe(true);
      } else {
        expect(dialled).toEqual(plan.urls.slice(0, plan.abortAt));
        expect(result.refused).toBe(true);
      }
    }
  });

  it("never re-dials a URL, in any operation, under concurrency", async () => {
    const { ledger } = await runStress(mixedFleet(32));
    const seen = new Set(ledger.dials.map((d) => d.url));
    expect(seen.size).toBe(ledger.dials.length);
  });

  it("refuses post-abort dials only for the operation that aborted", async () => {
    const plans = mixedFleet(24);
    const { ledger } = await runStress(plans);

    for (const refusal of ledger.refusedDials) {
      const plan = plans.find((p) => p.op === refusal.op);
      expect(plan).toBeDefined();
      expect(plan!.abortAt !== null || plan!.abortUpFront).toBe(true);
    }
  });
});

// ------------------------------------------------- 2. Byte / latch isolation
describe("stress: latch ledgers stay private to their operation", () => {
  it("gives every operation its own latch identity and clean audit", async () => {
    const { outcomes } = await runStress(mixedFleet(24));

    const ids = outcomes.map((o) => o.result.latch!.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { plan, result } of outcomes) {
      // A pre-aborted operation is frozen before its first dial, so the latch
      // legitimately records the refused dial attempt. Nothing else may.
      const allowed = plan.abortUpFront ? ["no_dial_after_freeze"] : [];
      expect(result.latch!.violations.map((v) => v.invariant)).toEqual(allowed);
    }
  });

  it("freezes only aborted operations and leaves clean ones open", async () => {
    const plans = mixedFleet(24);
    const { outcomes } = await runStress(plans);

    for (const { plan, result } of outcomes) {
      const aborted = plan.abortUpFront || plan.abortAt !== null;
      expect(result.latch!.state).toBe(aborted ? "frozen" : "open");
      expect(result.latch!.frozenCode).toBe(aborted ? "caller_aborted" : null);
    }
  });

  it("accounts bytes only for the operation that earned them", async () => {
    const plans = mixedFleet(24);
    const { outcomes } = await runStress(plans);

    for (const { plan, result } of outcomes) {
      if (plan.abortUpFront) {
        expect(result.latch!.dials).toBe(0);
        expect(result.latch!.bytes).toBe(0);
        expect(result.bytes).toBe(0);
      } else if (plan.abortAt === null) {
        expect(result.latch!.dials).toBe(plan.urls.length);
        expect(result.bytes).toBeGreaterThan(0);
        expect(result.text).toContain(`Report ${plan.op}`);
      } else {
        // The cut dial is counted (the latch was still open when it was
        // gated); the abort lands inside it, so no bytes are ever earned.
        expect(result.latch!.dials).toBe(plan.abortAt! + 1);
        expect(result.bytes).toBe(0);
        expect(result.text).toBeNull();
      }
    }
  });

  it("keeps a clean operation's byte count independent of fleet size", async () => {
    const solo = await runStress([planFor(0, 3, null)]);
    const crowded = await runStress([planFor(0, 3, null), ...mixedFleet(16).slice(1)]);

    const soloBytes = solo.outcomes[0]!.result.latch!.bytes;
    const crowdedBytes = crowded.outcomes[0]!.result.latch!.bytes;
    expect(crowdedBytes).toBe(soloBytes);
  });
});

// ------------------------------------------------- 3. Audit isolation
describe("stress: audit trails contain only their own operation's hops", () => {
  it("emits events naming only URLs from the owning operation", async () => {
    const { outcomes } = await runStress(mixedFleet(24));

    for (const { plan, events } of outcomes) {
      for (const event of events) {
        expect(plan.urls).toContain(event.payload!.from);
        if (event.payload!.to) expect(plan.urls).toContain(event.payload!.to);
        expect(event.cellId).toBe(`mission-${plan.op}`);
      }
    }
  });

  it("audits exactly one dense, ordered event per followed hop", async () => {
    const plans = mixedFleet(24);
    const { outcomes } = await runStress(plans);

    for (const { plan, events } of outcomes) {
      const expected = plan.abortUpFront
        ? 0
        : plan.abortAt === null
          ? plan.urls.length - 1
          : plan.abortAt;
      expect(events).toHaveLength(expected);
      expect(events.map((e) => e.payload!.hopIndex)).toEqual(
        Array.from({ length: expected }, (_, i) => i),
      );
      expect(events.every((e) => e.name === REDIRECT_FOLLOWED_EVENT)).toBe(true);
    }
  });

  it("produces identical trails whether run alone or amid a noisy fleet", async () => {
    const subject = planFor(0, 3, 2, 1);
    const solo = await runStress([subject]);
    const crowded = await runStress([subject, ...mixedFleet(20).slice(1)]);

    const strip = (o: RunOutcome) => o.events.map((e) => ({ ...e.payload, mission: undefined }));
    expect(strip(crowded.outcomes[0]!)).toEqual(strip(solo.outcomes[0]!));
    expect(crowded.outcomes[0]!.result.diagnostics?.chainDepth).toBe(
      solo.outcomes[0]!.result.diagnostics?.chainDepth,
    );
  });
});

// ------------------------------------------------- 4. Timing variety
describe("stress: isolation holds across abort timings and repeated runs", () => {
  it("survives aborts staggered across microtask ticks", async () => {
    const plans = Array.from({ length: 20 }, (_, op) =>
      op % 2 === 0 ? planFor(op, 3, null) : planFor(op, 3, 1 + (op % 3), op % 5),
    );
    const { ledger, outcomes } = await runStress(plans);

    for (const { plan, result } of outcomes) {
      const dialled = ledger.dialsFor(plan.op);
      if (plan.abortAt === null) {
        expect(result.ok).toBe(true);
        expect(dialled).toEqual(plan.urls);
      } else {
        expect(result.refused).toBe(true);
        expect(dialled).toHaveLength(plan.abortAt);
      }
    }
  });

  it("is deterministic across repeated runs of the same fleet", async () => {
    const shape = (outcomes: RunOutcome[]) =>
      outcomes.map((o) => ({
        op: o.plan.op,
        ok: o.result.ok,
        state: o.result.latch!.state,
        hops: o.result.hops.length,
        depth: o.result.diagnostics?.chainDepth ?? null,
      }));

    const first = await runStress(mixedFleet(16));
    const second = await runStress(mixedFleet(16));
    expect(shape(second.outcomes)).toEqual(shape(first.outcomes));
  });

  it("keeps every clean operation successful even when most neighbours abort", async () => {
    const plans = Array.from({ length: 24 }, (_, op) =>
      op % 6 === 0 ? planFor(op, 2, null) : planFor(op, 3, 1, op % 4),
    );
    const { outcomes } = await runStress(plans);

    const clean = outcomes.filter((o) => o.plan.abortAt === null);
    expect(clean.length).toBeGreaterThan(0);
    for (const { plan, result } of clean) {
      expect(result.ok).toBe(true);
      expect(result.text).toContain(`Report ${plan.op}`);
      expect(result.latch!.state).toBe("open");
    }
  });
});
