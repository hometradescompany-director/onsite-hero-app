// Steward Research — no streaming body chunks written after refusal.
//
// The byte-level suite proved that no *materialised* body (string, buffer) is
// ever handed to the wire for a refused target. A streaming body is stricter:
// its bytes do not exist until the transport pulls them. The failure mode is
// therefore not "bytes were written" but "the generator was advanced" — a pull
// that runs user code, touches state, and, on a real transport, means the first
// chunk has already been framed onto the socket.
//
// The instrument here is a wire that behaves like a streaming transport: given
// an async-iterable body it drains it chunk by chunk, recording every chunk it
// managed to pull, and — like a real transport — pulls nothing at all once the
// operation's signal is aborted. A refused hop must leave the generator at zero
// pulls, permanently.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface StreamWrite {
  url: string;
  /** Chunks the transport actually pulled off the body, in order. */
  chunks: string[];
  /** Total bytes pulled. */
  bytes: number;
}

interface StreamWire {
  writes: StreamWrite[];
  /** Writes that were not resolver lookups. */
  retrievals: StreamWrite[];
  signals: AbortSignal[];
  /** Targets the transport refused to pull from because the signal was aborted. */
  blocked: string[];
}

/** A counting async-generator body: records how many times it was advanced. */
function countingBody(chunks: string[]) {
  const state = { pulls: 0, yielded: [] as string[], finished: false, returned: false };
  async function* gen() {
    try {
      for (const c of chunks) {
        state.pulls += 1;
        yield c;
        state.yielded.push(c);
      }
      state.finished = true;
    } finally {
      state.returned = true;
    }
  }
  return { state, body: gen() };
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

function isAsyncIterable(v: unknown): v is AsyncIterable<unknown> {
  return typeof v === "object" && v !== null && Symbol.asyncIterator in v;
}

/**
 * Serve a scripted chain over a *streaming* wire.
 *
 * Unlike a buffering stub, this one drains async-iterable bodies, so any pull
 * the adapter causes is observable in the generator's own counter.
 */
function serveStreamWire(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): StreamWire {
  const wire: StreamWire = { writes: [], retrievals: [], signals: [], blocked: [] };

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) wire.signals.push(signal);

    // A real streaming transport pulls nothing once the operation is cancelled:
    // the body generator is never advanced, not even for its first chunk.
    if (signal?.aborted) {
      wire.blocked.push(url);
      throw signal.reason ?? new Error("aborted");
    }

    const write: StreamWrite = { url, chunks: [], bytes: 0 };
    wire.writes.push(write);

    // Drain a streaming body exactly as a transport would.
    const body = init?.body as unknown;
    if (isAsyncIterable(body)) {
      for await (const chunk of body) {
        const text = typeof chunk === "string" ? chunk : String(chunk);
        write.chunks.push(text);
        write.bytes += new TextEncoder().encode(text).length;
      }
    } else if (typeof body === "string") {
      write.chunks.push(body);
      write.bytes += new TextEncoder().encode(body).length;
    }

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return new Response(JSON.stringify(answer), { status: 200 });
    }

    wire.retrievals.push(write);
    const route = routes[url];
    if (!route) return new Response("no route", { status: 404 });
    return route();
  });

  return wire;
}

/** Nothing streamed to `target`, and the operation is cancelled with a refusal. */
function expectNoStreamToTarget(wire: StreamWire, target: string) {
  const addressed = wire.writes.filter((w) => w.url === target);
  expect(addressed).toEqual([]);
  expect(addressed.flatMap((w) => w.chunks)).toEqual([]);
  expect(addressed.reduce((n, w) => n + w.bytes, 0)).toBe(0);
  const signal = wire.signals.find((s) => s.aborted);
  expect(signal?.aborted).toBe(true);
  expect(isRetrievalRefusal(signal?.reason)).toBe(true);
}

/** Every retrieval the adapter DID make streamed zero chunks. */
function expectNoChunksAnywhere(wire: StreamWire) {
  for (const w of wire.writes) {
    expect(w.chunks).toEqual([]);
    expect(w.bytes).toBe(0);
  }
}

// -------------------------------------------------- 1. Refused hops stream nothing
describe("no streaming chunks reach refused targets", () => {
  const cases: Array<{ name: string; target: string; match: RegExp }> = [
    { name: "an internal-domain hop", target: "https://vault.internal/keys", match: /refused/i },
    { name: "a localhost hop", target: "http://localhost:9000/admin", match: /refused/i },
    { name: "a loopback IP-literal hop", target: "http://127.0.0.1:8080/metrics", match: /refused/i },
    { name: "an RFC1918 IP-literal hop", target: "http://10.0.0.7/internal", match: /refused/i },
    { name: "a link-local hop", target: "http://169.254.169.254/latest/meta-data", match: /refused/i },
    { name: "an https→http downgrade hop", target: "http://mirror.example/plain", match: /downgrade/i },
  ];

  for (const { name, target, match } of cases) {
    it(`streams zero chunks to ${name}`, async () => {
      const wire = serveStreamWire({
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.refused).toBe(true);
      expect(result.error).toMatch(match);
      expectNoStreamToTarget(wire, target);
      expectNoChunksAnywhere(wire);
    });
  }

  it("streams nothing to a hop that rebinds private at hop time", async () => {
    const target = "https://rebind.example/data";
    const wire = serveStreamWire(
      {
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["127.0.0.1"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://a.example/start");

    expect(result.refused).toBe(true);
    expectNoStreamToTarget(wire, target);
  });

  it("streams nothing to the hop past the redirect budget", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 2; i++) {
      routes[`https://h${i}.example/x`] = () => redirect(`https://h${i + 1}.example/x`);
    }
    const wire = serveStreamWire(routes);

    const result = await fetchSource("https://h0.example/x");

    expect(result.refused).toBe(true);
    expectNoStreamToTarget(wire, `https://h${MAX_REDIRECTS + 1}.example/x`);
    expectNoChunksAnywhere(wire);
  });

  it("streams nothing on an honest chain either — the adapter never sends a body", async () => {
    const wire = serveStreamWire({
      "https://a.example/start": () => redirect("https://b.example/mid"),
      "https://b.example/mid": () => ok(),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(true);
    expectNoChunksAnywhere(wire);
    expect(wire.blocked).toEqual([]);
  });
});

// ------------------------------- 2. A generator body staged before refusal never advances
describe("an async-generator body is never advanced after refusal", () => {
  async function refuseAndGetSignal(target: string) {
    const wire = serveStreamWire({
      "https://a.example/start": () => redirect(target),
      [target]: () => ok("SHOULD NEVER BE SERVED"),
    });
    const result = await fetchSource("https://a.example/start");
    expect(result.refused).toBe(true);
    const signal = wire.signals.find((s) => s.aborted);
    expect(signal).toBeDefined();
    return { wire, signal: signal! };
  }

  it("pulls zero chunks from a generator body issued on the aborted signal", async () => {
    const target = "https://vault.internal/keys";
    const { wire, signal } = await refuseAndGetSignal(target);
    const { state, body } = countingBody(["chunk-1", "chunk-2", "chunk-3"]);

    await expect(
      fetch(target, { method: "POST", body: body as unknown as BodyInit, signal }),
    ).rejects.toSatisfy((e: unknown) => isRetrievalRefusal(e));

    // The decisive assertion: the generator was never advanced once.
    expect(state.pulls).toBe(0);
    expect(state.yielded).toEqual([]);
    expect(state.finished).toBe(false);
    expect(wire.blocked).toContain(target);
    expect(wire.writes.map((w) => w.url)).not.toContain(target);
  });

  it("pulls zero chunks even from an infinite generator body", async () => {
    const target = "http://10.1.2.3/internal";
    const { signal } = await refuseAndGetSignal(target);

    let pulls = 0;
    async function* infinite() {
      for (;;) {
        pulls += 1;
        yield "x".repeat(1024);
      }
    }

    await expect(
      fetch(target, { method: "PUT", body: infinite() as unknown as BodyInit, signal }),
    ).rejects.toSatisfy((e: unknown) => isRetrievalRefusal(e));

    expect(pulls).toBe(0);
  });

  it("leaves the generator resumable-but-unused: no chunk was consumed by the refused write", async () => {
    const target = "https://printer.local/status";
    const { signal } = await refuseAndGetSignal(target);
    const { state, body } = countingBody(["a", "b"]);

    await expect(
      fetch(target, { body: body as unknown as BodyInit, signal }),
    ).rejects.toSatisfy((e: unknown) => isRetrievalRefusal(e));
    expect(state.pulls).toBe(0);

    // Draining it by hand afterwards proves nothing had been taken from it.
    const drained: string[] = [];
    for await (const c of body) drained.push(c);
    expect(drained).toEqual(["a", "b"]);
    expect(state.finished).toBe(true);
  });

  it("refuses every subsequent streaming attempt with the same reason and zero pulls", async () => {
    const target = "http://169.254.169.254/latest/meta-data";
    const { wire, signal } = await refuseAndGetSignal(target);

    const totals: number[] = [];
    for (let i = 0; i < 3; i++) {
      const { state, body } = countingBody([`attempt-${i}-a`, `attempt-${i}-b`]);
      await expect(
        fetch(`${target}?attempt=${i}`, {
          method: "POST",
          body: body as unknown as BodyInit,
          signal,
        }),
      ).rejects.toBe(signal.reason);
      totals.push(state.pulls);
    }

    expect(totals).toEqual([0, 0, 0]);
    expect(wire.blocked).toHaveLength(3);
  });

  it("pulls zero chunks from a ReadableStream body backed by a generator", async () => {
    const target = "https://vault.internal/secrets";
    const { signal } = await refuseAndGetSignal(target);

    let pulls = 0;
    // highWaterMark 0 means the stream pulls only when a consumer asks, so any
    // pull observed here was caused by the write attempt, not by construction.
    const stream = new ReadableStream<string>(
      {
        pull(controller) {
          pulls += 1;
          controller.enqueue("secret-chunk");
          controller.close();
        },
      },
      { highWaterMark: 0 },
    );


    await expect(
      fetch(target, { method: "POST", body: stream as unknown as BodyInit, signal }),
    ).rejects.toSatisfy((e: unknown) => isRetrievalRefusal(e));

    expect(pulls).toBe(0);
    expect(stream.locked).toBe(false);
  });

  it("does not advance a generator staged concurrently with several refused writes", async () => {
    const target = "https://vault.internal/bulk";
    const { signal } = await refuseAndGetSignal(target);

    const bodies = [0, 1, 2, 3, 4].map((i) => countingBody([`b${i}-1`, `b${i}-2`]));
    const results = await Promise.allSettled(
      bodies.map((b, i) =>
        fetch(`${target}/${i}`, { method: "POST", body: b.body as unknown as BodyInit, signal }),
      ),
    );

    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(bodies.map((b) => b.state.pulls)).toEqual([0, 0, 0, 0, 0]);
  });
});
