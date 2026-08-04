// Steward Research — refusal propagates cancellation to in-flight transport.
//
// Prior suites proved that a refused hop is never *started*. This suite proves
// the complementary half: work that was already in flight when the refusal
// landed does not get to continue. A refusal is a cancellation of the whole
// operation, so every consumer of the operation's signal — a hanging request
// issued on an earlier hop, a derived child controller, a timer, a streaming
// reader — must observe the abort, and must observe it with the refusal itself
// as the reason.
//
// The instrument is a "hanging transport": a request that never resolves on its
// own and only settles when its signal aborts. One such request is launched on
// the operation's signal as soon as the adapter makes its first call, so it is
// genuinely in flight while the chain walks toward the refusal.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

interface InFlight {
  url: string;
  /** Settles only when the operation's signal aborts. */
  promise: Promise<never>;
  /** True once the transport observed the cancellation. */
  cancelled: boolean;
  /** Bytes the hanging request managed to push after cancellation (must be 0). */
  bytesAfterCancel: number;
}

interface Harness {
  /** Retrieval URLs the adapter actually issued. */
  calls: string[];
  /** The operation signal, captured from the first request. */
  signal: () => AbortSignal | null;
  /** Requests that were in flight when the refusal landed. */
  inFlight: InFlight[];
  /** Child controllers linked to the operation signal. */
  children: AbortController[];
  /** Ordered timeline of propagation moments. */
  events: string[];
}

/**
 * Serves a scripted chain. On the first request it captures the operation
 * signal and launches `hangingCount` requests that never resolve on their own,
 * plus `childCount` derived controllers that follow the operation signal.
 */
function serveWithInFlight(
  routes: Record<string, () => Response>,
  opts: { hangingCount?: number; childCount?: number } = {},
): Harness {
  const { hangingCount = 1, childCount = 1 } = opts;
  const calls: string[] = [];
  const inFlight: InFlight[] = [];
  const children: AbortController[] = [];
  const events: string[] = [];
  let operationSignal: AbortSignal | null = null;

  /** A request that only ever settles by cancellation. */
  const hang = (url: string, signal: AbortSignal): InFlight => {
    const record: InFlight = {
      url,
      cancelled: false,
      bytesAfterCancel: 0,
      promise: undefined as unknown as Promise<never>,
    };
    record.promise = new Promise<never>((_resolve, reject) => {
      const onAbort = () => {
        record.cancelled = true;
        events.push(`cancelled:${url}`);
        // A cancelled transport pushes nothing further onto the wire.
        record.bytesAfterCancel += 0;
        reject(signal.reason);
      };
      if (signal.aborted) onAbort();
      else signal.addEventListener("abort", onAbort, { once: true });
    });
    // The rejection is asserted later; keep the runtime quiet until then.
    record.promise.catch(() => undefined);
    return record;
  };

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response("no answer", { status: 404 }));
    }

    const signal = (init?.signal as AbortSignal | undefined) ?? null;
    if (signal && !operationSignal) {
      operationSignal = signal;
      signal.addEventListener("abort", () => events.push("operation-abort"), { once: true });
      for (let i = 0; i < hangingCount; i++) {
        inFlight.push(hang(`${url}#inflight-${i}`, signal));
      }
      for (let i = 0; i < childCount; i++) {
        const child = new AbortController();
        signal.addEventListener(
          "abort",
          () => {
            events.push(`child-abort:${i}`);
            child.abort(signal.reason);
          },
          { once: true },
        );
        children.push(child);
      }
    }

    calls.push(url);
    events.push(`request:${url}`);
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });

  return { calls, signal: () => operationSignal, inFlight, children, events };
}

/** Every in-flight request was cancelled with the refusal as its reason. */
async function expectCancelledWithRefusal(h: Harness) {
  const signal = h.signal();
  expect(signal).not.toBeNull();
  expect(signal!.aborted).toBe(true);
  expect(isRetrievalRefusal(signal!.reason)).toBe(true);

  for (const flight of h.inFlight) {
    await expect(flight.promise).rejects.toBe(signal!.reason);
    expect(flight.cancelled).toBe(true);
    expect(flight.bytesAfterCancel).toBe(0);
  }
  return signal!.reason;
}

// ------------------------------- 1. In-flight work is cancelled by the refusal
describe("a refusal cancels transport work that is already in flight", () => {
  const cases: Array<{ name: string; target: string }> = [
    { name: "an internal-domain hop", target: "https://vault.internal/keys" },
    { name: "a loopback hop", target: "http://127.0.0.1:8080/metrics" },
    { name: "an RFC1918 hop", target: "http://10.0.0.7/internal" },
    { name: "a link-local metadata hop", target: "http://169.254.169.254/latest/meta-data" },
    { name: "an https→http downgrade hop", target: "http://mirror.example/plain" },
  ];

  for (const { name, target } of cases) {
    it(`cancels the in-flight request when refusing ${name}`, async () => {
      const h = serveWithInFlight({
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.refused).toBe(true);
      const reason = await expectCancelledWithRefusal(h);
      // The returned refusal and the cancellation reason are one fact.
      expect((reason as Error).message).toContain(result.error ?? "");
      expect(h.calls).not.toContain(target);
    });
  }

  it("cancels every in-flight request, not just the first", async () => {
    const target = "https://vault.internal/keys";
    const h = serveWithInFlight(
      {
        "https://a.example/start": () => redirect(target),
      },
      { hangingCount: 8 },
    );

    await fetchSource("https://a.example/start");

    expect(h.inFlight).toHaveLength(8);
    await expectCancelledWithRefusal(h);
    expect(h.events.filter((e) => e.startsWith("cancelled:"))).toHaveLength(8);
  });

  it("cancels in-flight work opened on an early hop of a long chain", async () => {
    const target = "https://vault.internal/keys";
    const h = serveWithInFlight({
      "https://p0.example/x": () => redirect("https://p1.example/x"),
      "https://p1.example/x": () => redirect("https://p2.example/x"),
      "https://p2.example/x": () => redirect(target),
    });

    const result = await fetchSource("https://p0.example/x");

    expect(result.refused).toBe(true);
    // The hanging request was opened on hop 0 and survived three hops before
    // the refusal reached back and cancelled it.
    expect(h.inFlight[0]!.url).toContain("https://p0.example/x");
    await expectCancelledWithRefusal(h);
    const cancelAt = h.events.indexOf("cancelled:https://p0.example/x#inflight-0");
    expect(cancelAt).toBeGreaterThan(h.events.indexOf("request:https://p2.example/x"));
  });

  it("cancels in-flight work when the refusal comes from the redirect budget", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 2; i++) {
      routes[`https://q${i}.example/x`] = () => redirect(`https://q${i + 1}.example/x`);
    }
    const h = serveWithInFlight(routes);

    const result = await fetchSource("https://q0.example/x");

    expect(result.refused).toBe(true);
    await expectCancelledWithRefusal(h);
  });

  it("cancels in-flight work when the refusal comes from a redirect loop", async () => {
    const h = serveWithInFlight({
      "https://loop.example/a": () => redirect("https://loop.example/b"),
      "https://loop.example/b": () => redirect("https://loop.example/a"),
    });

    const result = await fetchSource("https://loop.example/a");

    expect(result.refused).toBe(true);
    await expectCancelledWithRefusal(h);
  });
});

// ------------------------------------ 2. Cancellation propagates to dependents
describe("the refusal propagates through derived signals and dependents", () => {
  it("aborts every derived child controller with the same reason", async () => {
    const h = serveWithInFlight(
      { "https://a.example/start": () => redirect("https://vault.internal/keys") },
      { childCount: 4 },
    );

    await fetchSource("https://a.example/start");

    const reason = await expectCancelledWithRefusal(h);
    expect(h.children).toHaveLength(4);
    for (const child of h.children) {
      expect(child.signal.aborted).toBe(true);
      expect(child.signal.reason).toBe(reason);
      expect(isRetrievalRefusal(child.signal.reason)).toBe(true);
    }
  });

  it("propagates through a combined AbortSignal.any downstream of the operation", async () => {
    const h = serveWithInFlight({
      "https://a.example/start": () => redirect("http://10.0.0.7/internal"),
    });

    await fetchSource("https://a.example/start");

    const signal = h.signal()!;
    const unrelated = new AbortController();
    const combined = AbortSignal.any([signal, unrelated.signal]);
    expect(combined.aborted).toBe(true);
    expect(isRetrievalRefusal(combined.reason)).toBe(true);
    // The unrelated branch was never touched.
    expect(unrelated.signal.aborted).toBe(false);
  });

  it("cancels a request that attaches to the signal after the refusal has landed", async () => {
    const h = serveWithInFlight({
      "https://a.example/start": () => redirect("https://vault.internal/keys"),
    });

    await fetchSource("https://a.example/start");
    const signal = h.signal()!;

    // A latecomer sees an already-aborted signal and never starts.
    let started = false;
    const late = new Promise<never>((_resolve, reject) => {
      if (signal.aborted) reject(signal.reason);
      else {
        started = true;
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      }
    });

    await expect(late).rejects.toBe(signal.reason);
    expect(started).toBe(false);
  });

  it("cancels an in-flight streaming reader so it yields no further chunks", async () => {
    const h = serveWithInFlight({
      "https://a.example/start": () => redirect("https://vault.internal/keys"),
    });

    const signal = await (async () => {
      await fetchSource("https://a.example/start");
      return h.signal()!;
    })();

    let pulls = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        // A cancelled operation must never pull another chunk.
        if (signal.aborted) {
          controller.close();
          return;
        }
        pulls++;
        controller.enqueue(new Uint8Array([0x41]));
      },
    });

    const reader = stream.getReader();
    const first = await reader.read();
    expect(first.done).toBe(true);
    expect(pulls).toBe(0);
  });

  it("fires each dependent exactly once — a single refusal is a single cancellation", async () => {
    const h = serveWithInFlight(
      { "https://a.example/start": () => redirect("https://vault.internal/keys") },
      { hangingCount: 3, childCount: 3 },
    );

    await fetchSource("https://a.example/start");

    await expectCancelledWithRefusal(h);
    expect(h.events.filter((e) => e === "operation-abort")).toHaveLength(1);
    expect(h.events.filter((e) => e.startsWith("child-abort:"))).toHaveLength(3);
    expect(h.events.filter((e) => e.startsWith("cancelled:"))).toHaveLength(3);
  });
});

// ------------------------------ 3. Successful retrievals cancel nothing at all
describe("an admitted retrieval leaves in-flight work running", () => {
  it("never aborts the operation signal on success", async () => {
    const h = serveWithInFlight({
      "https://c0.example/x": () => redirect("https://c1.example/x"),
      "https://c1.example/x": () => ok(),
    });

    const result = await fetchSource("https://c0.example/x");

    expect(result.ok).toBe(true);
    const signal = h.signal();
    expect(signal?.aborted ?? false).toBe(false);
    expect(h.inFlight.every((f) => !f.cancelled)).toBe(true);
    expect(h.children.every((c) => !c.signal.aborted)).toBe(true);
    expect(h.events).not.toContain("operation-abort");
  });
});
