// Steward Research — refused hops never reach the connect / open-socket path.
//
// Earlier suites proved no *bytes* are written for a refused hop. This one goes
// one layer lower: the socket itself. A write can only exist if a socket was
// opened first, so the strongest possible claim is that `connect()` is never
// called for a refused target — not "called and then closed", not "called and
// then discarded", but never entered at all.
//
// The instrument is a dialer sitting beneath the fetch stub. Every fetch that
// is actually issued must first ask the dialer for a socket, keyed by origin.
// The dialer records:
//   - `connects`: every connect attempt, in order, with its origin
//   - `sockets`: every socket handed out (open/closed state)
//   - `refusedDials`: dial attempts made while the operation signal was aborted
// Allocation is simulated on the caller side (Headers + a filled 4KiB buffer)
// so the tests show that preparing a request is not the same as opening one.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  isRetrievalRefusal,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

interface Socket {
  id: number;
  origin: string;
  open: boolean;
}

interface Dialer {
  /** Origins connect() was entered for, in call order. */
  connects: string[];
  /** Full URLs whose dial was attempted, in call order. */
  dialedUrls: string[];
  /** Sockets handed out by the dialer. */
  sockets: Socket[];
  /** Dial attempts made after the operation was cancelled (never connect). */
  refusedDials: string[];
  /** Ordered timeline of connect / abort moments. */
  events: string[];
  signals: AbortSignal[];
  abortAt: () => number;
  /** Attempt a dial by hand, exactly as a prepared-but-late write would. */
  dial: (url: string, init?: RequestInit) => Promise<Response>;
}

const redirect = (location: string, status = 302) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/**
 * A fetch stub whose only way to reach the network is through a dialer. The
 * dialer refuses to open a socket once the operation's signal is aborted, the
 * way a cancelled request never reaches the connect syscall.
 */
function serveWithDialer(
  routes: Record<string, () => Response>,
  dns: (name: string) => string[] = () => [],
): Dialer {
  const connects: string[] = [];
  const dialedUrls: string[] = [];
  const sockets: Socket[] = [];
  const refusedDials: string[] = [];
  const events: string[] = [];
  const signals: AbortSignal[] = [];
  const watched = new Set<AbortSignal>();
  let nextSocketId = 1;

  const dial = (url: string, init?: RequestInit): Promise<Response> => {
    const signal = init?.signal ?? null;
    if (signal) {
      signals.push(signal);
      if (!watched.has(signal)) {
        watched.add(signal);
        signal.addEventListener("abort", () => events.push("abort"), { once: true });
      }
    }

    dialedUrls.push(url);

    // Cancelled operation: the dial is refused before connect() is entered.
    if (signal?.aborted) {
      refusedDials.push(url);
      events.push(`refused-dial:${url}`);
      return Promise.reject(signal.reason ?? new Error("aborted"));
    }

    // The DNS-over-HTTPS resolver is a separate concern from hop transport; it
    // is answered without touching the socket pool under test.
    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      events.push(`resolve:${name}`);
      const addresses = dns(name);
      const answer = addresses.length
        ? { Answer: addresses.map((data) => ({ type: 1, data })) }
        : {};
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }

    // The connect / open-socket path proper.
    const origin = new URL(url).origin;
    connects.push(origin);
    events.push(`connect:${origin}`);
    const socket: Socket = { id: nextSocketId++, origin, open: true };
    sockets.push(socket);

    const route = routes[url];
    const response = route ? route() : new Response("no route", { status: 404 });
    socket.open = false;
    return Promise.resolve(response);
  };

  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
    dial(String(input), init),
  );

  return {
    connects,
    dialedUrls,
    sockets,
    refusedDials,
    events,
    signals,
    abortAt: () => events.indexOf("abort"),
    dial,
  };
}

/** Allocate a fully prepared request the way a hop would, before dialling it. */
function allocatePreparedRequest(url: string) {
  const headers = new Headers({
    "content-type": "application/octet-stream",
    authorization: "Bearer staged-secret",
    "x-hop-target": url,
  });
  const buffer = new Uint8Array(4096).fill(0x41);
  return { headers, buffer };
}

/** No connect was entered for the refused origin, and the abort came first. */
function expectNoConnectFor(d: Dialer, target: string) {
  const origin = new URL(target).origin;
  expect(d.connects).not.toContain(origin);
  expect(d.sockets.some((s) => s.origin === origin)).toBe(false);
  const abortAt = d.abortAt();
  expect(abortAt).toBeGreaterThanOrEqual(0);
  for (const [i, e] of d.events.entries()) {
    if (e.startsWith("connect:")) expect(i).toBeLessThan(abortAt);
    if (e.startsWith("refused-dial:")) expect(i).toBeGreaterThan(abortAt);
  }
  const signal = d.signals.find((s) => s.aborted);
  expect(isRetrievalRefusal(signal?.reason)).toBe(true);
  return signal!;
}

// --------------------------------------------- 1. No connect for refused hops
describe("refused hops never enter the connect path", () => {
  const cases: Array<{ name: string; target: string }> = [
    { name: "an internal-domain hop", target: "https://vault.internal/keys" },
    { name: "a localhost hop", target: "http://localhost:9000/admin" },
    { name: "a loopback IP-literal hop", target: "http://127.0.0.1:8080/metrics" },
    { name: "an RFC1918 IP-literal hop", target: "http://10.0.0.7/internal" },
    { name: "a link-local metadata hop", target: "http://169.254.169.254/latest/meta-data" },
    { name: "an https→http downgrade hop", target: "http://mirror.example/plain" },
  ];

  for (const { name, target } of cases) {
    it(`opens zero sockets for ${name}`, async () => {
      const d = serveWithDialer({
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.refused).toBe(true);
      expectNoConnectFor(d, target);
      // Exactly one socket exists: the admitted origin that served the redirect.
      expect(d.connects).toEqual(["https://a.example"]);
      expect(d.dialedUrls).not.toContain(target);
    });
  }

  it("connects only for admitted hops in a multi-hop chain, then stops at the refusal", async () => {
    const target = "https://vault.internal/keys";
    const d = serveWithDialer({
      "https://p0.example/x": () => redirect("https://p1.example/x"),
      "https://p1.example/x": () => redirect("https://p2.example/x"),
      "https://p2.example/x": () => redirect(target),
      [target]: () => ok("SHOULD NEVER BE SERVED"),
    });

    const result = await fetchSource("https://p0.example/x");

    expect(result.refused).toBe(true);
    expect(d.connects).toEqual([
      "https://p0.example",
      "https://p1.example",
      "https://p2.example",
    ]);
    expectNoConnectFor(d, target);
    // Every socket opened was for an admitted hop and is now closed.
    expect(d.sockets).toHaveLength(3);
    expect(d.sockets.every((s) => !s.open)).toBe(true);
  });

  it("opens no socket for a hop that only DNS reveals as private", async () => {
    const target = "https://rebind.example/data";
    const d = serveWithDialer(
      {
        "https://a.example/start": () => redirect(target),
        [target]: () => ok("SHOULD NEVER BE SERVED"),
      },
      (name) => (name === "rebind.example" ? ["10.0.0.9"] : ["93.184.216.34"]),
    );

    const result = await fetchSource("https://a.example/start");

    expect(result.refused).toBe(true);
    // The resolver was consulted; the connect path never was.
    expect(d.events.some((e) => e === "resolve:rebind.example")).toBe(true);
    expectNoConnectFor(d, target);
    expect(d.connects).toEqual(["https://a.example"]);
  });

  it("opens no socket for the hop past the redirect budget", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 2; i++) {
      routes[`https://q${i}.example/x`] = () => redirect(`https://q${i + 1}.example/x`);
    }
    const d = serveWithDialer(routes);

    const result = await fetchSource("https://q0.example/x");

    expect(result.refused).toBe(true);
    expect(d.connects).toHaveLength(MAX_REDIRECTS + 1);
    expectNoConnectFor(d, `https://q${MAX_REDIRECTS + 1}.example/x`);
  });

  it("opens no second socket when a redirect loops back to an already-visited hop", async () => {
    const d = serveWithDialer({
      "https://loop.example/a": () => redirect("https://loop.example/b"),
      "https://loop.example/b": () => redirect("https://loop.example/a"),
    });

    const result = await fetchSource("https://loop.example/a");

    expect(result.refused).toBe(true);
    // Two admitted hops, both on the same origin; the loop hop never dialled.
    expect(d.dialedUrls.filter((u) => !u.startsWith("https://dns.google"))).toEqual([
      "https://loop.example/a",
      "https://loop.example/b",
    ]);
    expect(d.abortAt()).toBe(d.events.length - 1);
  });
});

// ------------------------- 2. Allocation before refusal is still not a connect
describe("allocated headers and buffers never become an open socket", () => {
  async function refuse(target: string) {
    const d = serveWithDialer({
      "https://a.example/start": () => redirect(target),
      [target]: () => ok("SHOULD NEVER BE SERVED"),
    });
    const result = await fetchSource("https://a.example/start");
    expect(result.refused).toBe(true);
    return { d, signal: expectNoConnectFor(d, target) };
  }

  it("refuses the dial for a request whose headers and 4KiB buffer were prepared first", async () => {
    const target = "https://vault.internal/keys";
    const { d, signal } = await refuse(target);
    const { headers, buffer } = allocatePreparedRequest(target);

    // Allocation genuinely happened.
    expect(headers.get("authorization")).toBe("Bearer staged-secret");
    expect(buffer.byteLength).toBe(4096);

    await expect(
      d.dial(target, { method: "POST", headers, body: buffer, signal }),
    ).rejects.toBe(signal.reason);

    expect(d.refusedDials).toEqual([target]);
    expect(d.connects).toEqual(["https://a.example"]);
    expect(d.sockets).toHaveLength(1);
  });

  it("refuses the dial when allocation preceded the refusal decision", async () => {
    const target = "http://10.1.2.3/internal";
    const { headers, buffer } = allocatePreparedRequest(target);
    const { d, signal } = await refuse(target);

    await expect(
      d.dial(target, { method: "PUT", headers, body: buffer, signal }),
    ).rejects.toBe(signal.reason);

    expect(d.connects).not.toContain("http://10.1.2.3");
    expect(d.sockets.every((s) => s.origin === "https://a.example")).toBe(true);
  });

  it("refuses every one of several prepared dials without opening a socket", async () => {
    const target = "https://printer.local/status";
    const { d, signal } = await refuse(target);
    const prepared = [1, 2, 3].map((i) => ({
      url: `${target}?hop=${i}`,
      ...allocatePreparedRequest(`${target}?hop=${i}`),
    }));

    for (const p of prepared) {
      await expect(
        d.dial(p.url, { method: "POST", headers: p.headers, body: p.buffer, signal }),
      ).rejects.toBe(signal.reason);
    }

    expect(d.refusedDials).toEqual(prepared.map((p) => p.url));
    expect(d.connects).toEqual(["https://a.example"]);
    const abortAt = d.abortAt();
    for (const p of prepared) {
      expect(d.events.indexOf(`refused-dial:${p.url}`)).toBeGreaterThan(abortAt);
    }
  });

  it("refuses concurrently prepared dials, opening zero additional sockets", async () => {
    const target = "https://vault.internal/bulk";
    const { d, signal } = await refuse(target);

    const results = await Promise.allSettled(
      [0, 1, 2, 3, 4].map((i) => {
        const { headers, buffer } = allocatePreparedRequest(`${target}/${i}`);
        return d.dial(`${target}/${i}`, { method: "POST", headers, body: buffer, signal });
      }),
    );

    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(d.refusedDials).toHaveLength(5);
    expect(d.sockets).toHaveLength(1);
  });

  it("keeps refusing dials indefinitely — a refused signal never reopens the pool", async () => {
    const target = "https://vault.internal/late";
    const { d, signal } = await refuse(target);
    const before = d.sockets.length;

    for (let attempt = 0; attempt < 10; attempt++) {
      const { headers, buffer } = allocatePreparedRequest(target);
      await expect(
        d.dial(target, { method: "POST", headers, body: buffer, signal }),
      ).rejects.toBe(signal.reason);
    }

    expect(d.sockets).toHaveLength(before);
    expect(d.refusedDials).toHaveLength(10);
  });
});

// ------------------------------------------ 3. Admitted retrievals still dial
describe("admitted retrievals still open exactly the sockets they need", () => {
  it("connects once per admitted hop and never aborts", async () => {
    const d = serveWithDialer({
      "https://c0.example/x": () => redirect("https://c1.example/x"),
      "https://c1.example/x": () => ok(),
    });

    const result = await fetchSource("https://c0.example/x");

    expect(result.ok).toBe(true);
    expect(d.connects).toEqual(["https://c0.example", "https://c1.example"]);
    expect(d.refusedDials).toEqual([]);
    expect(d.abortAt()).toBe(-1);
    expect(d.sockets.every((s) => !s.open)).toBe(true);
  });
});
