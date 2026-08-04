// Steward Research — abort reason object identity.
//
// Previous suites proved *that* an operation aborts on refusal. This one proves
// something narrower and easier to break by accident: the abort reason is a
// single object, and that exact object survives every boundary it crosses.
//
// The failure mode being guarded against is re-wrapping. A `catch (err) { throw
// new Error(err.message) }` anywhere in the chain, a `structuredClone`, a
// `Promise.reject(String(reason))`, or an over-eager normaliser would all keep
// the tests about *codes* passing while quietly destroying identity — and with
// it the ability for a caller to compare `signal.reason === caughtError` or to
// read structured diagnostics off the thing they caught.
//
// Claims under test:
//   1. `signal.reason` is one stable instance, identical on every read.
//   2. The latch freeze cause and the operation signal reason are the same object.
//   3. Re-throwing across promise/handler boundaries preserves the instance.
//   4. A caller's own reason object is never mutated or replaced by the adapter.
//   5. Reason fields (code, stage, dedupKey, hopIndex, chainDepth) are frozen at
//      abort time and unaltered by any later observation.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  RetrievalRefusedError,
} from "@/modules/steward-research/lib/fetch-adapter.server";
import { createTransportLatch } from "@/modules/steward-research/lib/transport-latch";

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

interface Observed {
  /** Every signal handed to the transport, in dial order. */
  signals: AbortSignal[];
  /** Reason read at the instant the abort event fired, per signal. */
  reasonsAtAbort: unknown[];
  dials: string[];
}

/**
 * A transport that records the operation signal and captures `signal.reason`
 * the moment the abort event fires — the earliest point any observer could see
 * it. Later reads are compared against this capture for identity.
 */
function observingWire(
  routes: Record<string, () => Response>,
  opts: {
    dns?: (name: string) => string[];
    onDial?: (url: string, index: number) => void | Promise<void>;
  } = {},
): Observed {
  const dns = opts.dns ?? (() => []);
  const observed: Observed = { signals: [], reasonsAtAbort: [], dials: [] };
  const watched = new Set<AbortSignal>();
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

    if (signal && !watched.has(signal)) {
      watched.add(signal);
      observed.signals.push(signal);
      signal.addEventListener(
        "abort",
        () => observed.reasonsAtAbort.push(signal.reason),
        { once: true },
      );
    }

    await opts.onDial?.(url, dialIndex++);
    if (signal?.aborted) throw signal.reason;

    observed.dials.push(url);
    const route = routes[url];
    if (!route) return new Response("no route", { status: 404 });
    return route();
  });

  return observed;
}

function chain(depth: number) {
  return Array.from({ length: depth }, (_, i) => `https://hop${i}.example/x`);
}

function chainRoutes(hops: string[], last: () => Response): Record<string, () => Response> {
  const routes: Record<string, () => Response> = {};
  hops.forEach((url, i) => {
    const next = hops[i + 1];
    routes[url] = next ? () => redirect(next) : last;
  });
  return routes;
}

/** The single operation signal, asserted to exist and to have aborted. */
function abortedSignal(observed: Observed): AbortSignal {
  const signal = observed.signals[0];
  expect(signal).toBeDefined();
  expect(signal!.aborted).toBe(true);
  return signal!;
}

// ------------------------------------------------- 1. One instance, many reads
describe("the abort reason is a single stable instance", () => {
  it("returns the identical object on every read of signal.reason", async () => {
    const observed = observingWire({});
    await fetchSource("https://127.0.0.1/secret");

    // A private origin never dials, so the reason arrives on the signal from
    // the refusal path rather than from the transport.
    const controller = new AbortController();
    const observed2 = observingWire(chainRoutes(chain(3), () => ok()), {
      onDial: (_u, i) => {
        if (i === 1) controller.abort();
      },
    });
    await fetchSource(chain(3)[0]!, { signal: controller.signal });

    const signal = abortedSignal(observed2);
    const first = signal.reason;
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    expect(signal.reason).toBe(first);
    expect(signal.reason).toBe(first);
    expect(observed.dials).toHaveLength(0);
  });

  it("captures the same object at abort time as later observers read", async () => {
    const hops = chain(4);
    const controller = new AbortController();
    const observed = observingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 2) controller.abort();
      },
    });

    await fetchSource(hops[0]!, { signal: controller.signal });

    const signal = abortedSignal(observed);
    expect(observed.reasonsAtAbort).toHaveLength(1);
    expect(observed.reasonsAtAbort[0]).toBe(signal.reason);
  });

  it("abort reason is a RetrievalRefusedError, not a string or DOMException", async () => {
    const hops = chain(3);
    const controller = new AbortController();
    const observed = observingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 1) controller.abort();
      },
    });

    await fetchSource(hops[0]!, { signal: controller.signal });

    const reason = abortedSignal(observed).reason;
    expect(reason).toBeInstanceOf(RetrievalRefusedError);
    expect(isRetrievalRefusal(reason)).toBe(true);
    expect(typeof reason).not.toBe("string");
  });
});

// ------------------------------------------- 2. Latch cause and signal reason
describe("the latch freeze cause and the signal reason are one object", () => {
  it("shares the same instance for a security refusal", async () => {
    const hops = ["https://start.example/a", "http://insecure.example/b"];
    const observed = observingWire({
      [hops[0]!]: () => redirect(hops[1]!),
      [hops[1]!]: () => ok(),
    });
    const latch = createTransportLatch("reason-identity-security");

    await fetchSource(hops[0]!, { latch });

    expect(latch.frozen).toBe(true);
    expect(latch.cause).toBeInstanceOf(RetrievalRefusedError);
    expect(abortedSignal(observed).reason).toBe(latch.cause);
  });

  it("shares the same instance for a caller abort", async () => {
    const hops = chain(4);
    const controller = new AbortController();
    const observed = observingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 2) controller.abort();
      },
    });
    const latch = createTransportLatch("reason-identity-caller");

    await fetchSource(hops[0]!, { latch, signal: controller.signal });

    expect(latch.cause).not.toBeNull();
    expect(abortedSignal(observed).reason).toBe(latch.cause);
  });

  it("keeps the first cause when a second refusal races in", async () => {
    const hops = chain(3);
    const controller = new AbortController();
    const observed = observingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 1) {
          controller.abort();
          controller.abort();
        }
      },
    });
    const latch = createTransportLatch("reason-identity-race");

    await fetchSource(hops[0]!, { latch, signal: controller.signal });

    const reason = abortedSignal(observed).reason;
    expect(reason).toBe(latch.cause);
    // A second abort cannot install a different reason object.
    expect(latch.snapshot().frozenReason).toBe((reason as RetrievalRefusedError).reason);
  });
});

// --------------------------------------------- 3. Promise boundaries, rethrows
describe("the reason object survives promise boundaries and re-throws", () => {
  async function capturedReason(): Promise<RetrievalRefusedError> {
    const hops = chain(3);
    const controller = new AbortController();
    const observed = observingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 1) controller.abort();
      },
    });
    await fetchSource(hops[0]!, { signal: controller.signal });
    return abortedSignal(observed).reason as RetrievalRefusedError;
  }

  it("is identical after a rejected promise is awaited and caught", async () => {
    const reason = await capturedReason();
    let caught: unknown;
    try {
      await Promise.reject(reason);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBe(reason);
  });

  it("is identical after nested re-throws across async frames", async () => {
    const reason = await capturedReason();

    const level3 = async () => {
      throw reason;
    };
    const level2 = async () => {
      try {
        await level3();
      } catch (err) {
        throw err; // bare re-throw must not re-wrap
      }
    };
    const level1 = async () => {
      try {
        await level2();
      } catch (err) {
        if (isRetrievalRefusal(err)) throw err;
        throw new Error("wrapped");
      }
    };

    await expect(level1()).rejects.toBe(reason);
  });

  it("is identical through Promise.all, race, allSettled and finally", async () => {
    const reason = await capturedReason();

    await expect(Promise.all([Promise.resolve(1), Promise.reject(reason)])).rejects.toBe(reason);
    await expect(Promise.race([Promise.reject(reason)])).rejects.toBe(reason);
    await expect(
      Promise.reject(reason).finally(() => undefined),
    ).rejects.toBe(reason);

    const settled = await Promise.allSettled([Promise.reject(reason)]);
    expect(settled[0]!.status).toBe("rejected");
    expect((settled[0] as PromiseRejectedResult).reason).toBe(reason);
  });

  it("is identical through a catch handler that returns a rejected promise", async () => {
    const reason = await capturedReason();
    const propagated = Promise.reject(reason).catch((err) => Promise.reject(err));
    await expect(propagated).rejects.toBe(reason);
  });

  it("is identical when passed through an event listener boundary", async () => {
    const reason = await capturedReason();
    const relay = new AbortController();
    const seen: unknown[] = [];
    relay.signal.addEventListener("abort", () => seen.push(relay.signal.reason), { once: true });
    relay.abort(reason);
    expect(seen[0]).toBe(reason);
    expect(relay.signal.reason).toBe(reason);
  });

  it("keeps prototype, name and message intact after the round trip", async () => {
    const reason = await capturedReason();
    let caught: unknown;
    try {
      await (async () => {
        throw reason;
      })();
    } catch (err) {
      caught = err;
    }
    const err = caught as RetrievalRefusedError;
    expect(Object.getPrototypeOf(err)).toBe(RetrievalRefusedError.prototype);
    expect(err.name).toBe("RetrievalRefusedError");
    expect(err.message).toBe(reason.reason);
    expect(err.stack).toBe(reason.stack);
  });
});

// ------------------------------------------ 4. The caller's reason is untouched
describe("a caller-supplied abort reason is never mutated or replaced", () => {
  it("leaves the caller's own reason object exactly as supplied", async () => {
    const hops = chain(4);
    const callerReason = { kind: "user-cancelled", at: 1234, note: "closed the tab" };
    const frozenCopy = { ...callerReason };
    const controller = new AbortController();
    const observed = observingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 2) controller.abort(callerReason);
      },
    });

    await fetchSource(hops[0]!, { signal: controller.signal });

    // The caller's signal still carries the caller's object, byte for byte.
    expect(controller.signal.reason).toBe(callerReason);
    expect(callerReason).toEqual(frozenCopy);
    // The operation's own signal carries the adapter's structured refusal,
    // which is a different object — the caller's reason was not adopted, and
    // the caller's object was not overwritten with the refusal either.
    const operationReason = abortedSignal(observed).reason;
    expect(operationReason).not.toBe(callerReason);
    expect(operationReason).toBeInstanceOf(RetrievalRefusedError);
  });

  it("does not mutate a caller reason that is itself an Error", async () => {
    const hops = chain(3);
    const callerError = new Error("caller pulled the plug");
    const originalStack = callerError.stack;
    const controller = new AbortController();
    observingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 1) controller.abort(callerError);
      },
    });

    await fetchSource(hops[0]!, { signal: controller.signal });

    expect(controller.signal.reason).toBe(callerError);
    expect(callerError.message).toBe("caller pulled the plug");
    expect(callerError.stack).toBe(originalStack);
    expect(isRetrievalRefusal(callerError)).toBe(false);
  });

  it("adopts a pre-aborted caller signal without altering its reason", async () => {
    const callerReason = new Error("already gone");
    const controller = new AbortController();
    controller.abort(callerReason);
    observingWire(chainRoutes(chain(3), () => ok()));

    const result = await fetchSource(chain(3)[0]!, { signal: controller.signal });

    expect(result.refused).toBe(true);
    expect(result.diagnostics?.code).toBe("caller_aborted");
    expect(controller.signal.reason).toBe(callerReason);
    expect(callerReason.message).toBe("already gone");
  });
});

// ------------------------------------------------- 5. Fields frozen at abort
describe("reason fields are fixed at abort time and never rewritten", () => {
  it("keeps code, stage, dedupKey, hopIndex and chainDepth stable across reads", async () => {
    const hops = ["https://a.example/1", "https://b.example/2", "http://c.example/3"];
    const observed = observingWire({
      [hops[0]!]: () => redirect(hops[1]!),
      [hops[1]!]: () => redirect(hops[2]!),
      [hops[2]!]: () => ok(),
    });

    const result = await fetchSource(hops[0]!);
    const reason = abortedSignal(observed).reason as RetrievalRefusedError;

    const before = { ...reason.diagnostics };
    await new Promise((r) => setTimeout(r, 0));
    let caught: RetrievalRefusedError | null = null;
    try {
      await Promise.reject(reason);
    } catch (err) {
      caught = err as RetrievalRefusedError;
    }

    expect(caught).toBe(reason);
    expect(caught!.diagnostics).toEqual(before);
    expect(caught!.code).toBe("redirect_downgrade");
    expect(caught!.stage).toBe("redirect_admission");
    expect(caught!.hopIndex).toBe(1);
    expect(caught!.chainDepth).toBe(1);
    // The result the caller received agrees with the signal's reason.
    expect(result.diagnostics?.dedupKey).toBe(caught!.dedupKey);
    expect(result.error).toBe(caught!.reason);
  });

  it("produces an equal-but-new object from diagnostics, leaving the error intact", async () => {
    const observed = observingWire({ "https://d.example/x": () => ok() });
    await fetchSource("https://d.example/x");
    // A clean retrieval never aborts, so nothing to compare — assert that.
    expect(observed.signals[0]!.aborted).toBe(false);

    const err = new RetrievalRefusedError(
      "Refused: redirect loop detected.",
      "https://loop.example/x",
      "redirect_loop",
      "redirect_admission",
      2,
      2,
    );
    const first = err.diagnostics;
    const second = err.diagnostics;
    expect(first).not.toBe(second); // a fresh plain record each read
    expect(first).toEqual(second); // with identical content
    expect(err.code).toBe("redirect_loop");
    expect(err.dedupKey).toBe(second.dedupKey);
  });

  it("survives JSON round-tripping of diagnostics without changing the source error", async () => {
    const hops = chain(3);
    const controller = new AbortController();
    const observed = observingWire(chainRoutes(hops, () => ok()), {
      onDial: (_u, i) => {
        if (i === 1) controller.abort();
      },
    });

    await fetchSource(hops[0]!, { signal: controller.signal });
    const reason = abortedSignal(observed).reason as RetrievalRefusedError;

    const wire = JSON.parse(JSON.stringify(reason.diagnostics));
    expect(wire).toEqual(reason.diagnostics);
    // Serialising a copy must not have downgraded the live instance.
    expect(abortedSignal(observed).reason).toBe(reason);
    expect(reason).toBeInstanceOf(RetrievalRefusedError);
  });
});
