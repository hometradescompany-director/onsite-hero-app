// Steward Research — no body or chunked-encoding bytes after refusal, even
// when the body was already partially queued.
//
// Earlier suites proved the easy case: a refused hop never *starts* writing.
// This suite proves the harder, mid-flight case. A request whose body is a
// stream can be half-way through the wire's chunked framer when a refusal is
// detected somewhere else in the operation. At that instant the framer holds:
//
//   * chunks already framed and flushed  — legitimately on the wire,
//   * a chunk pulled but not yet framed  — must never reach the wire,
//   * chunks still queued in the source  — must never be pulled,
//   * the terminal `0\r\n\r\n` chunk     — must never be written.
//
// The instrument is a chunked-transfer framer. It writes each chunk as
// `<hex-size>\r\n<data>\r\n` and closes the message with `0\r\n\r\n`, exactly
// as `Transfer-Encoding: chunked` does, and it consults the operation's signal
// immediately before every pull and every flush. The invariant: once the
// operation refuses, the framer's byte ledger is pinned at whatever prefix had
// already been flushed, the terminator is absent, and the message is left
// deliberately unterminated rather than quietly completed.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

// ------------------------------------------------------------ chunked framer

interface ChunkedMessage {
  url: string;
  /** Chunk payloads flushed to the wire, in order. */
  flushed: string[];
  /** Raw bytes on the wire for this message, framing included. */
  wireBytes: number;
  /** Payload bytes only, framing excluded. */
  payloadBytes: number;
  /** Whether the terminal `0\r\n\r\n` chunk was written. */
  terminated: boolean;
  /** Whether the framer stopped because the signal aborted. */
  abortedMidStream: boolean;
  /** Chunks pulled from the source but discarded unflushed. */
  discarded: string[];
}

interface ChunkedWire {
  messages: ChunkedMessage[];
  /** Retrieval frames (redirect hops etc.) the adapter caused. */
  retrievals: string[];
  signals: AbortSignal[];
  /** The signal driving the retrieval operation (never a resolver signal). */
  operationSignal: AbortSignal | null;
  /**
   * Let the held first retrieval hop proceed. The wire parks that hop so a
   * test can start an upload on the same signal and get its prefix framed
   * before the chain runs on into its refusal.
   */
  releaseFirstHop: () => void;
  /** Requests refused outright because the signal was already aborted. */
  blocked: string[];
  totalWireBytes: () => number;
  totalPayloadBytes: () => number;
}

const CRLF = "\r\n";
const encoder = new TextEncoder();
const size = (s: string) => encoder.encode(s).length;

/** Bytes a chunked framer puts on the wire for one payload chunk. */
const framedSize = (chunk: string) =>
  size(chunk.length.toString(16)) + 2 + size(chunk) + 2;
const TERMINATOR_BYTES = size(`0${CRLF}${CRLF}`);

function isAsyncIterable(v: unknown): v is AsyncIterable<string> {
  return typeof v === "object" && v !== null && Symbol.asyncIterator in v;
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/**
 * A transport that frames streaming bodies with chunked transfer-encoding and
 * honours the operation's signal at every pull and every flush boundary.
 */
function chunkedWire(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): ChunkedWire {
  const wire: ChunkedWire = {
    messages: [],
    retrievals: [],
    signals: [],
    blocked: [],
    operationSignal: null,
    releaseFirstHop: () => {},
    totalWireBytes: () => wire.messages.reduce((n, m) => n + m.wireBytes, 0),
    totalPayloadBytes: () => wire.messages.reduce((n, m) => n + m.payloadBytes, 0),
  };

  let firstHopHeld = true;
  const firstHopGate = new Promise<void>((resolve) => {
    wire.releaseFirstHop = () => {
      firstHopHeld = false;
      resolve();
    };
  });

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const signal = init?.signal ?? null;
    if (signal) wire.signals.push(signal);
    if (signal && !url.startsWith("https://dns.google/resolve") && !url.startsWith("https://upload.example/")) {
      wire.operationSignal ??= signal;
    }

    if (signal?.aborted) {
      wire.blocked.push(url);
      throw signal.reason ?? new Error("aborted");
    }

    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return new Response(JSON.stringify(answer), { status: 200 });
    }

    const body = init?.body as unknown;
    if (isAsyncIterable(body)) {
      const message: ChunkedMessage = {
        url,
        flushed: [],
        wireBytes: 0,
        payloadBytes: 0,
        terminated: false,
        abortedMidStream: false,
        discarded: [],
      };
      wire.messages.push(message);

      for await (const chunk of body) {
        // A chunk has been pulled off the source and sits in the framer.
        if (signal?.aborted) {
          // It never becomes a frame: no size line, no payload, no CRLF.
          message.discarded.push(chunk);
          message.abortedMidStream = true;
          break;
        }
        message.flushed.push(chunk);
        message.payloadBytes += size(chunk);
        message.wireBytes += framedSize(chunk);
      }

      if (signal?.aborted) {
        message.abortedMidStream = true;
      } else {
        // Only a message that ran to completion is terminated.
        message.wireBytes += TERMINATOR_BYTES;
        message.terminated = true;
      }

      if (signal?.aborted) throw signal.reason ?? new Error("aborted");
      return routes[url]?.() ?? new Response("no route", { status: 404 });
    }

    wire.retrievals.push(url);
    if (firstHopHeld) await firstHopGate;
    return routes[url]?.() ?? new Response("no route", { status: 404 });
  });

  return wire;
}

/**
 * A body that yields `beforeGate` chunks, then parks on a gate, then would
 * yield `afterGate` chunks. Parking mid-stream is what "partially queued"
 * means: the framer holds a flushed prefix while the rest is still pending.
 */
function gatedBody(beforeGate: string[], afterGate: string[]) {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const state = { pulls: 0, reachedGate: false, pastGate: false, closed: false };

  async function* gen() {
    try {
      for (const chunk of beforeGate) {
        state.pulls += 1;
        yield chunk;
      }
      state.reachedGate = true;
      await gate;
      state.pastGate = true;
      for (const chunk of afterGate) {
        state.pulls += 1;
        yield chunk;
      }
    } finally {
      state.closed = true;
    }
  }

  return { state, body: gen(), open };
}

/** Wait until the gated body has parked, so the prefix is genuinely queued. */
async function untilParked(state: { reachedGate: boolean }) {
  for (let i = 0; i < 200 && !state.reachedGate; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  expect(state.reachedGate).toBe(true);
}

/** A chain whose final hop redirects to a target that must be refused. */
function hostileChain(hops: number, target: string) {
  const routes: Record<string, () => Response> = {};
  for (let i = 0; i < hops; i++) routes[`https://hop${i}.example/`] = () => redirect(`https://hop${i + 1}.example/`);
  routes[`https://hop${hops}.example/`] = () => redirect(target);
  routes[target] = () => ok("<html><title>SHOULD NEVER BE SERVED</title></html>");
  return { start: "https://hop0.example/", routes };
}

// ------------------------------------------------- 1. the partially queued body

describe("a partially queued body stops writing the instant a refusal aborts", () => {
  it("flushes only the pre-abortion prefix and never the queued remainder", async () => {
    const chain = hostileChain(2, "https://10.0.0.9/internal");
    const wire = chunkedWire(chain.routes);

    const queued = gatedBody(["alpha", "bravo", "charlie"], ["delta", "echo", "foxtrot"]);

    // The retrieval and the upload share one operation signal. The upload's
    // prefix is already framed on the wire when the retrieval hits its
    // refusal, so the abortion lands mid-body.
    const retrieval = fetchSource(chain.start);
    const signal = await waitForSignal(wire);
    const inflight = fetch("https://upload.example/stream", {
      method: "POST",
      body: queued.body as unknown as BodyInit,
      signal,
    }).catch((error) => error);

    wire.releaseFirstHop();
    await untilParked(queued.state);
    const result = await retrieval;
    expect(result.refused).toBe(true);

    // Release the gate *after* the refusal. The remainder must go nowhere.
    queued.open();
    const error = await inflight;
    expect(isRetrievalRefusal(error)).toBe(true);

    const message = wire.messages.find((m) => m.url === "https://upload.example/stream")!;
    expect(message.flushed).toEqual(["alpha", "bravo", "charlie"]);
    expect(message.abortedMidStream).toBe(true);
    expect(message.terminated).toBe(false);
    expect(message.payloadBytes).toBe(size("alphabravocharlie"));
    expect(message.wireBytes).toBe(
      framedSize("alpha") + framedSize("bravo") + framedSize("charlie"),
    );
    // Not one byte of the remainder, and no terminal chunk.
    for (const chunk of ["delta", "echo", "foxtrot"]) {
      expect(message.flushed).not.toContain(chunk);
    }
  });

  for (const prefix of [0, 1, 2, 3, 5]) {
    it(`pins the ledger at ${prefix} queued chunk(s) regardless of how much remained`, async () => {
      const chain = hostileChain(1, "https://vault.internal/keys");
      const wire = chunkedWire(chain.routes);

      const before = Array.from({ length: prefix }, (_v, i) => `pre-${i}`);
      const after = Array.from({ length: 8 }, (_v, i) => `post-${i}`);
      const queued = gatedBody(before, after);

      const retrieval = fetchSource(chain.start);
      const signal = await waitForSignal(wire);
      const inflight = fetch("https://upload.example/stream", {
        method: "PUT",
        body: queued.body as unknown as BodyInit,
        signal,
      }).catch((error) => error);

      wire.releaseFirstHop();
    await untilParked(queued.state);
      expect((await retrieval).refused).toBe(true);
      queued.open();
      await inflight;

      const message = wire.messages.at(-1)!;
      const expectedWire = before.reduce((n, c) => n + framedSize(c), 0);
      expect(message.flushed).toEqual(before);
      expect(message.wireBytes).toBe(expectedWire);
      expect(message.payloadBytes).toBe(before.reduce((n, c) => n + size(c), 0));
      expect(message.terminated).toBe(false);
      expect(message.flushed.some((c) => c.startsWith("post-"))).toBe(false);
    });
  }

  it("discards a chunk that was pulled but not yet framed when the abort lands", async () => {
    const chain = hostileChain(1, "http://downgrade.example/plain");
    const wire = chunkedWire(chain.routes);

    const queued = gatedBody(["queued-1"], ["in-hand"]);
    const retrieval = fetchSource(chain.start);
    const signal = await waitForSignal(wire);
    const inflight = fetch("https://upload.example/stream", {
      method: "POST",
      body: queued.body as unknown as BodyInit,
      signal,
    }).catch((error) => error);

    wire.releaseFirstHop();
    await untilParked(queued.state);
    expect((await retrieval).refused).toBe(true);
    queued.open();
    await inflight;

    const message = wire.messages.at(-1)!;
    // The post-gate chunk was pulled from the source, then dropped unframed.
    expect(message.discarded).toEqual(["in-hand"]);
    expect(message.flushed).toEqual(["queued-1"]);
    expect(message.wireBytes).toBe(framedSize("queued-1"));
    expect(message.terminated).toBe(false);
    // The generator was still closed cleanly — no leaked iterator.
    expect(queued.state.closed).toBe(true);
  });
});

// ------------------------------------------------ 2. chunked framing specifics

describe("no chunked-encoding framing bytes are emitted after refusal", () => {
  it("never writes the terminal 0-length chunk for an aborted message", async () => {
    const chain = hostileChain(0, "https://169.254.169.254/latest/meta-data");
    const wire = chunkedWire(chain.routes);

    const queued = gatedBody(["only"], ["never"]);
    const retrieval = fetchSource(chain.start);
    const signal = await waitForSignal(wire);
    const inflight = fetch("https://upload.example/stream", {
      method: "POST",
      body: queued.body as unknown as BodyInit,
      signal,
    }).catch((error) => error);

    wire.releaseFirstHop();
    await untilParked(queued.state);
    await retrieval;
    queued.open();
    await inflight;

    const message = wire.messages.at(-1)!;
    expect(message.terminated).toBe(false);
    // Terminator bytes are excluded from the ledger.
    expect(message.wireBytes).toBe(framedSize("only"));
    expect(message.wireBytes).toBeLessThan(framedSize("only") + TERMINATOR_BYTES);
  });

  it("keeps the wire ledger identical before and after the gate is released", async () => {
    const chain = hostileChain(2, "https://printer.local/admin");
    const wire = chunkedWire(chain.routes);

    const queued = gatedBody(["a", "bb", "ccc"], ["dddd", "eeeee"]);
    const retrieval = fetchSource(chain.start);
    const signal = await waitForSignal(wire);
    const inflight = fetch("https://upload.example/stream", {
      method: "POST",
      body: queued.body as unknown as BodyInit,
      signal,
    }).catch((error) => error);

    wire.releaseFirstHop();
    await untilParked(queued.state);
    await retrieval;

    const atRefusal = { wire: wire.totalWireBytes(), payload: wire.totalPayloadBytes() };

    queued.open();
    await inflight;
    for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));

    expect(wire.totalWireBytes()).toBe(atRefusal.wire);
    expect(wire.totalPayloadBytes()).toBe(atRefusal.payload);
  });

  it("blocks a second partially queued upload started after the refusal", async () => {
    const chain = hostileChain(1, "https://192.168.0.10/config");
    const wire = chunkedWire(chain.routes);

    const first = gatedBody(["one"], ["two"]);
    const retrieval = fetchSource(chain.start);
    const signal = await waitForSignal(wire);
    const inflight = fetch("https://upload.example/first", {
      method: "POST",
      body: first.body as unknown as BodyInit,
      signal,
    }).catch((error) => error);

    wire.releaseFirstHop();
    await untilParked(first.state);
    await retrieval;
    first.open();
    await inflight;

    const second = gatedBody(["x"], ["y"]);
    const error = await fetch("https://upload.example/second", {
      method: "POST",
      body: second.body as unknown as BodyInit,
      signal,
    }).catch((e) => e);

    expect(isRetrievalRefusal(error)).toBe(true);
    expect(wire.blocked).toContain("https://upload.example/second");
    // The second body was never opened: no message, zero pulls.
    expect(wire.messages.some((m) => m.url === "https://upload.example/second")).toBe(false);
    expect(second.state.pulls).toBe(0);
  });
});

// --------------------------------------------- 3. concurrency and the control

describe("concurrent partially queued bodies all stop at their own prefix", () => {
  it("freezes every in-flight upload at the bytes it had already flushed", async () => {
    const chain = hostileChain(2, "https://10.1.2.3/internal");
    const wire = chunkedWire(chain.routes);

    const uploads = [
      { name: "u0", body: gatedBody(["a0"], ["z0", "z1"]) },
      { name: "u1", body: gatedBody(["b0", "b1"], ["z2"]) },
      { name: "u2", body: gatedBody([], ["z3", "z4"]) },
    ];

    const retrieval = fetchSource(chain.start);
    const signal = await waitForSignal(wire);
    const inflight = uploads.map((u) =>
      fetch(`https://upload.example/${u.name}`, {
        method: "POST",
        body: u.body.body as unknown as BodyInit,
        signal,
      }).catch((error) => error),
    );

    wire.releaseFirstHop();
    for (const u of uploads) await untilParked(u.body.state);
    expect((await retrieval).refused).toBe(true);

    for (const u of uploads) u.body.open();
    const errors = await Promise.all(inflight);
    expect(errors.every((e) => isRetrievalRefusal(e))).toBe(true);

    const byUrl = (name: string) =>
      wire.messages.find((m) => m.url === `https://upload.example/${name}`)!;
    expect(byUrl("u0").flushed).toEqual(["a0"]);
    expect(byUrl("u1").flushed).toEqual(["b0", "b1"]);
    expect(byUrl("u2").flushed).toEqual([]);
    expect(byUrl("u2").wireBytes).toBe(0);
    for (const u of uploads) {
      const message = byUrl(u.name);
      expect(message.terminated).toBe(false);
      expect(message.flushed.some((c) => c.startsWith("z"))).toBe(false);
    }
  });

  it("control: an unrefused chain frames the whole body and terminates it", async () => {
    const routes: Record<string, () => Response> = {
      "https://hop0.example/": () => redirect("https://hop1.example/"),
      "https://hop1.example/": () => ok(),
    };
    const wire = chunkedWire(routes);

    const queued = gatedBody(["alpha"], ["bravo", "charlie"]);
    const retrieval = fetchSource("https://hop0.example/");
    const signal = await waitForSignal(wire);
    const inflight = fetch("https://upload.example/stream", {
      method: "POST",
      body: queued.body as unknown as BodyInit,
      signal,
    }).catch((error) => error);

    wire.releaseFirstHop();
    await untilParked(queued.state);
    const result = await retrieval;
    expect(result.refused).toBeFalsy();

    queued.open();
    await inflight;

    const message = wire.messages.at(-1)!;
    expect(message.flushed).toEqual(["alpha", "bravo", "charlie"]);
    expect(message.terminated).toBe(true);
    expect(message.abortedMidStream).toBe(false);
    expect(message.wireBytes).toBe(
      framedSize("alpha") + framedSize("bravo") + framedSize("charlie") + TERMINATOR_BYTES,
    );
  });
});

/** The signal the adapter is driving the current operation with. */
async function waitForSignal(wire: ChunkedWire): Promise<AbortSignal> {
  for (let i = 0; i < 500 && wire.operationSignal === null; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  expect(wire.operationSignal).not.toBeNull();
  return wire.operationSignal!;
}
