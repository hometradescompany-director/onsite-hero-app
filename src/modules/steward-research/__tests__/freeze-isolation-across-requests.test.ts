// Steward Research — a frozen retrieval must not contaminate later ones.
//
// Every earlier freeze suite proves the negative: after abortion, the aborted
// operation writes nothing more, ever. This suite proves the matching
// positive, which is just as load-bearing and much easier to break: the freeze
// is scoped to one operation. A later, unrelated retrieval must get a fresh
// transport latch, dial normally, write headers and bytes, and complete.
//
// The failure mode being guarded against is a latch (or abort signal, or
// refusal reason) leaking into module-level state, so that one poisoned
// redirect silently bricks the adapter for the rest of the process.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
} from "@/modules/steward-research/lib/fetch-adapter.server";
import { createTransportLatch } from "@/modules/steward-research/lib/transport-latch";

afterEach(() => {
  vi.restoreAllMocks();
});

interface WireFrame {
  url: string;
  headerCount: number;
  /** Which signal (by index) the frame was issued under. */
  signalIndex: number;
}

interface SharedWire {
  frames: WireFrame[];
  refusedDials: string[];
  signals: AbortSignal[];
  framesFor: (urlPrefix: string) => WireFrame[];
  totalHeaders: () => number;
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

/**
 * One process-lifetime transport shared by every retrieval in a test, which is
 * the whole point: if a freeze were global, the second operation's frames
 * would never appear here. Frames are refused only when the *issuing*
 * operation's own signal has aborted.
 */
function sharedWire(
  routes: Record<string, () => Response>,
  opts: {
    dns?: (name: string) => string[];
    onDial?: (url: string, index: number) => void | Promise<void>;
  } = {},
): SharedWire {
  const dns = opts.dns ?? (() => []);
  const wire: SharedWire = {
    frames: [],
    refusedDials: [],
    signals: [],
    framesFor: (prefix) => wire.frames.filter((f) => f.url.startsWith(prefix)),
    totalHeaders: () => wire.frames.reduce((n, f) => n + f.headerCount, 0),
  };

  let dialIndex = 0;

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return new Response(JSON.stringify(answer), { status: 200 });
    }

    let signalIndex = signal ? wire.signals.indexOf(signal) : -1;
    if (signal && signalIndex === -1) {
      signalIndex = wire.signals.push(signal) - 1;
    }

    await opts.onDial?.(url, dialIndex++);

    if (signal?.aborted) {
      wire.refusedDials.push(url);
      throw signal.reason ?? new Error("wire frozen");
    }

    wire.frames.push({ url, headerCount: headerCountOf(init), signalIndex });
    const route = routes[url];
    if (!route) return new Response("no route", { status: 404 });
    return route();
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

const POISON = ["https://poison0.example/a", "https://poison1.example/a", "https://poison2.example/a"];
const CLEAN = ["https://clean0.example/b", "https://clean1.example/b"];

/** Routes covering both a poisoned chain and an independent clean chain. */
function bothChains() {
  return {
    ...chainRoutes(POISON, () => ok("<html><title>Poison</title></html>")),
    ...chainRoutes(CLEAN, () => ok("<html><title>Clean report</title></html>")),
  };
}

// ------------------------------------- 1. Caller abort does not leak forward
describe("a caller-aborted retrieval leaves the next request unaffected", () => {
  it("freezes the first operation, then writes the second normally", async () => {
    const controller = new AbortController();
    const wire = sharedWire(bothChains(), {
      onDial: (url) => {
        if (url === POISON[1]) controller.abort();
      },
    });

    const poisoned = await fetchSource(POISON[0]!, { signal: controller.signal });
    expect(poisoned.refused).toBe(true);
    expect(poisoned.diagnostics?.code).toBe("caller_aborted");
    expect(poisoned.latch?.state).toBe("frozen");

    const clean = await fetchSource(CLEAN[0]!);

    expect(clean.ok).toBe(true);
    expect(clean.refused ?? false).toBe(false);
    expect(clean.text).toContain("Clean report");
    expect(clean.finalUrl).toBe(CLEAN[1]);
    expect(wire.framesFor("https://clean").map((f) => f.url)).toEqual(CLEAN);
  });

  it("gives the second retrieval a distinct, open latch", async () => {
    const controller = new AbortController();
    sharedWire(bothChains(), {
      onDial: (url) => {
        if (url === POISON[1]) controller.abort();
      },
    });

    const poisoned = await fetchSource(POISON[0]!, { signal: controller.signal });
    const clean = await fetchSource(CLEAN[0]!);

    expect(poisoned.latch).toBeDefined();
    expect(clean.latch).toBeDefined();
    expect(clean.latch!.operationId).not.toBe(poisoned.latch!.operationId);
    expect(clean.latch!.state).toBe("open");
    expect(clean.latch!.frozenReason).toBeNull();
    expect(clean.latch!.frozenCode).toBeNull();
    expect(clean.latch!.blockedDials).toBe(0);
    expect(clean.latch!.blockedMutations).toBe(0);
    expect(clean.latch!.violations).toEqual([]);
  });

  it("counts real dials and bytes on the fresh transport", async () => {
    const controller = new AbortController();
    sharedWire(bothChains(), { onDial: (url) => { if (url === POISON[1]) controller.abort(); } });

    await fetchSource(POISON[0]!, { signal: controller.signal });
    const clean = await fetchSource(CLEAN[0]!);

    expect(clean.latch!.dials).toBeGreaterThan(0);
    expect(clean.latch!.bytes).toBeGreaterThan(0);
    expect(clean.latch!.frames).toBeGreaterThan(0);
    expect(clean.bytes).toBeGreaterThan(0);
    expect(clean.hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("does not reuse the aborted signal for the later request", async () => {
    const controller = new AbortController();
    const wire = sharedWire(bothChains(), {
      onDial: (url) => { if (url === POISON[1]) controller.abort(); },
    });

    await fetchSource(POISON[0]!, { signal: controller.signal });
    await fetchSource(CLEAN[0]!);

    const cleanFrames = wire.framesFor("https://clean");
    expect(cleanFrames.length).toBeGreaterThan(0);
    for (const frame of cleanFrames) {
      const signal = wire.signals[frame.signalIndex];
      expect(signal).toBeDefined();
      expect(signal!.aborted).toBe(false);
    }
  });
});

// -------------------------- 2. Security refusals do not leak forward either
describe("a security-refused redirect leaves the next request unaffected", () => {
  const dns = (name: string) => (name.includes("private") ? ["10.0.0.5"] : ["93.184.216.34"]);

  it("refuses the private hop, then completes an unrelated retrieval", async () => {
    const routes = {
      "https://public.example/a": () => redirect("https://private.example/inner"),
      ...chainRoutes(CLEAN, () => ok("<html><title>Clean report</title></html>")),
    };
    const wire = sharedWire(routes, { dns });

    const poisoned = await fetchSource("https://public.example/a");
    expect(poisoned.refused).toBe(true);
    expect(poisoned.latch?.state).toBe("frozen");
    expect(wire.frames.some((f) => f.url.includes("private"))).toBe(false);

    const clean = await fetchSource(CLEAN[0]!);
    expect(clean.ok).toBe(true);
    expect(clean.latch!.state).toBe("open");
    expect(wire.framesFor("https://clean").map((f) => f.url)).toEqual(CLEAN);
  });

  it("survives a run of alternating refused and clean retrievals", async () => {
    const routes = {
      "https://public.example/a": () => redirect("https://private.example/inner"),
      ...chainRoutes(CLEAN, () => ok("<html><title>Clean report</title></html>")),
    };
    const wire = sharedWire(routes, { dns });

    for (let round = 0; round < 4; round++) {
      const refused = await fetchSource("https://public.example/a");
      expect(refused.refused).toBe(true);

      const clean = await fetchSource(CLEAN[0]!);
      expect(clean.ok).toBe(true);
      expect(clean.latch!.state).toBe("open");
      expect(clean.latch!.violations).toEqual([]);
    }

    // Every clean round wrote its full two-hop chain: 4 rounds x 2 hops.
    expect(wire.framesFor("https://clean")).toHaveLength(8);
    expect(wire.frames.some((f) => f.url.includes("private"))).toBe(false);
  });
});

// ------------------------------- 3. Explicitly supplied latches stay scoped
describe("an explicitly frozen latch is never reused by a later retrieval", () => {
  it("refuses every dial on the frozen latch but not on a fresh one", async () => {
    const controller = new AbortController();
    const frozen = createTransportLatch("poisoned-op");
    const wire = sharedWire(bothChains(), {
      onDial: (url) => { if (url === POISON[1]) controller.abort(); },
    });

    const poisoned = await fetchSource(POISON[0]!, {
      latch: frozen,
      signal: controller.signal,
    });
    expect(poisoned.latch!.operationId).toBe("poisoned-op");
    expect(frozen.snapshot().state).toBe("frozen");

    // Re-using the frozen latch deliberately: it must refuse from the first dial.
    const reused = await fetchSource(CLEAN[0]!, { latch: frozen });
    expect(reused.ok).toBe(false);
    expect(reused.refused).toBe(true);
    expect(wire.framesFor("https://clean")).toEqual([]);

    // A fresh latch on the same wire writes normally.
    const clean = await fetchSource(CLEAN[0]!, { latch: createTransportLatch("clean-op") });
    expect(clean.ok).toBe(true);
    expect(clean.latch!.operationId).toBe("clean-op");
    expect(wire.framesFor("https://clean").map((f) => f.url)).toEqual(CLEAN);
  });

  it("keeps the frozen latch's counters pinned while the fresh one advances", async () => {
    const controller = new AbortController();
    const frozen = createTransportLatch("pinned-op");
    sharedWire(bothChains(), { onDial: (url) => { if (url === POISON[1]) controller.abort(); } });

    await fetchSource(POISON[0]!, { latch: frozen, signal: controller.signal });
    const pinned = frozen.snapshot();

    const clean = await fetchSource(CLEAN[0]!);
    expect(clean.ok).toBe(true);

    const after = frozen.snapshot();
    expect(after.bytes).toBe(pinned.bytes);
    expect(after.frames).toBe(pinned.frames);
    expect(after.dials).toBe(pinned.dials);
    expect(after.frozenReason).toBe(pinned.frozenReason);
    expect(clean.latch!.bytes).toBeGreaterThan(0);
  });
});

// ---------------------------------- 4. Concurrency: freeze one, not the rest
describe("a frozen retrieval running alongside others freezes only itself", () => {
  it("lets a concurrent clean retrieval finish while the other is aborted", async () => {
    const controller = new AbortController();
    const wire = sharedWire(bothChains(), {
      onDial: async (url) => {
        if (url === POISON[1]) controller.abort();
      },
    });

    const [poisoned, clean] = await Promise.all([
      fetchSource(POISON[0]!, { signal: controller.signal }),
      fetchSource(CLEAN[0]!),
    ]);

    expect(poisoned.refused).toBe(true);
    expect(clean.ok).toBe(true);
    expect(clean.text).toContain("Clean report");
    expect(wire.framesFor("https://clean").map((f) => f.url)).toEqual(CLEAN);
    expect(clean.latch!.state).toBe("open");
    expect(clean.latch!.operationId).not.toBe(poisoned.latch!.operationId);
  });

  it("keeps refusal reasons off the surviving operations", async () => {
    const controller = new AbortController();
    sharedWire(bothChains(), { onDial: (url) => { if (url === POISON[1]) controller.abort(); } });

    const results = await Promise.all([
      fetchSource(POISON[0]!, { signal: controller.signal }),
      fetchSource(CLEAN[0]!),
      fetchSource(CLEAN[0]!),
    ]);

    const [poisoned, ...survivors] = results;
    expect(isRetrievalRefusal({ ...poisoned })).toBe(false); // result is a value, not the error
    expect(poisoned!.error).toBeTruthy();
    for (const survivor of survivors) {
      expect(survivor.ok).toBe(true);
      expect(survivor.error ?? null).toBeNull();
      expect(survivor.diagnostics).toBeUndefined();
      expect(survivor.latch!.frozenCode).toBeNull();
    }
  });

  it("issues fresh latches for a burst of retrievals after a freeze", async () => {
    const controller = new AbortController();
    sharedWire(bothChains(), { onDial: (url) => { if (url === POISON[1]) controller.abort(); } });

    await fetchSource(POISON[0]!, { signal: controller.signal });

    const burst = await Promise.all(Array.from({ length: 5 }, () => fetchSource(CLEAN[0]!)));
    const ids = new Set(burst.map((r) => r.latch!.operationId));

    expect(burst.every((r) => r.ok)).toBe(true);
    expect(ids.size).toBe(5);
    expect(burst.every((r) => r.latch!.state === "open")).toBe(true);
    expect(burst.every((r) => r.latch!.violations.length === 0)).toBe(true);
  });
});
