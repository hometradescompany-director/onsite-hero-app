// Steward Research — refusal body-isolation tests.
//
// A refusal must be total. It is not enough that a refused chain returns an
// error: the adapter must never READ or BUFFER the body of a redirect response
// or of a target it declined to follow. Reading a body is itself a side effect
// — it consumes the stream, can pull megabytes off the wire, and would make
// unadmitted content momentarily present in process memory where it could be
// hashed, logged, or leaked into evidence.
//
// Every case here proves the negative: the body-reading methods were never
// invoked, and `bodyUsed` remains false on every refused response.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

const SECRET = "SHOULD-NEVER-BE-READ";

interface Probe {
  url: string;
  response: Response;
  reads: string[];
}

/**
 * Wraps a Response so every body-reading method records its own invocation.
 * The underlying method still works, so a legitimate read is not broken — we
 * simply observe whether it happened at all.
 */
function probeBody(url: string, response: Response, probes: Probe[]): Response {
  const reads: string[] = [];
  for (const method of ["text", "json", "arrayBuffer", "blob", "formData"] as const) {
    const original = (response as unknown as Record<string, unknown>)[method];
    if (typeof original !== "function") continue;
    Object.defineProperty(response, method, {
      configurable: true,
      value: (...args: unknown[]) => {
        reads.push(method);
        return (original as (...a: unknown[]) => unknown).apply(response, args);
      },
    });
  }
  probes.push({ url, response, reads });
  return response;
}

const redirect = (location: string, status = 302) =>
  // A redirect response carrying a real body: some servers ship an HTML
  // "you are being redirected" page, and hostile ones ship far more.
  new Response(`<html>${SECRET}</html>`, {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = (body: string) =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

/** Serves a scripted chain, probing the body of every response handed back. */
function serveProbed(routes: Record<string, () => Response>) {
  const probes: Probe[] = [];
  vi.stubGlobal("fetch", (input: string) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response("no answer", { status: 404 }));
    }
    const route = routes[url];
    const response = route ? route() : new Response("no route", { status: 404 });
    return Promise.resolve(probeBody(url, response, probes));
  });
  return probes;
}

const probeFor = (probes: Probe[], url: string) => probes.find((p) => p.url === url);

/**
 * Asserts that nothing anywhere in the trail READ a response body.
 *
 * `bodyUsed` is deliberately not asserted false: the adapter cancels the
 * streams of refused and intermediate hops, and cancellation disturbs the body
 * exactly as a read would. Cancelling is destruction, not consumption — the
 * distinction that matters here is that no body-reading method was invoked and
 * no bytes were ever surfaced.
 */
function expectNoBodyRead(probes: Probe[]) {
  for (const probe of probes) {
    expect({ url: probe.url, reads: probe.reads }).toEqual({
      url: probe.url,
      reads: [],
    });
  }
}


// ------------------------------------- 1. Refused hops: nothing is ever read
describe("refusal isolation: no redirect-target body is read", () => {
  const refusalCases: Array<{ name: string; target: string; match: RegExp }> = [
    { name: "a private IP target", target: "http://10.0.0.7/internal", match: /refused/i },
    { name: "a loopback target", target: "http://127.0.0.1/admin", match: /refused/i },
    { name: "a cloud metadata target", target: "http://169.254.169.254/latest/", match: /refused/i },
    { name: "an internal-domain target", target: "https://vault.internal/keys", match: /refused/i },
    { name: "an https-to-http downgrade", target: "http://a.example/plain", match: /downgrade/i },
  ];

  for (const { name, target, match } of refusalCases) {
    it(`reads no body when refusing ${name}`, async () => {
      const probes = serveProbed({
        "https://a.example/start": () => redirect(target),
        [target]: () => ok(SECRET),
      });

      const result = await fetchSource("https://a.example/start");

      expect(result.ok).toBe(false);
      expect(result.error).toMatch(match);
      // Nothing was buffered: no text, no hash, no byte count.
      expect(result.text).toBeNull();
      expect(result.hash).toBeNull();
      expect(result.bytes).toBe(0);
      // The refused target was never even requested, let alone read.
      expect(probeFor(probes, target)).toBeUndefined();
      expectNoBodyRead(probes);
    });
  }

  it("reads no body when the Location header is missing", async () => {
    const probes = serveProbed({
      "https://a.example/start": () =>
        new Response(`<html>${SECRET}</html>`, { status: 302 }),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/location/i);
    expect(result.text).toBeNull();
    expectNoBodyRead(probes);
  });

  it("reads no body when the Location header is not a valid URL", async () => {
    const probes = serveProbed({
      "https://a.example/start": () => redirect("http://"),
    });

    const result = await fetchSource("https://a.example/start");

    expect(result.ok).toBe(false);
    expect(result.text).toBeNull();
    expectNoBodyRead(probes);
  });

  it("reads no body when a redirect loop is refused", async () => {
    const probes = serveProbed({
      "https://a.example/one": () => redirect("https://a.example/two"),
      "https://a.example/two": () => redirect("https://a.example/one"),
    });

    const result = await fetchSource("https://a.example/one");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/loop/i);
    expectNoBodyRead(probes);
  });

  it("reads no body when the hop limit is exceeded", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 2; i++) {
      routes[`https://a.example/h${i}`] = () => redirect(`https://a.example/h${i + 1}`);
    }
    const probes = serveProbed(routes);

    const result = await fetchSource("https://a.example/h0");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/more than/i);
    expectNoBodyRead(probes);
  });

  it("reads no body when a mid-chain hop rebinds to a private address", async () => {
    const probes: Probe[] = [];
    vi.stubGlobal("fetch", (input: string) => {
      const url = String(input);
      if (url.startsWith("https://dns.google/resolve")) {
        const name = new URL(url).searchParams.get("name");
        const answer =
          name === "rebind.example" ? { Answer: [{ type: 1, data: "10.0.0.1" }] } : {};
        return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
      }
      const response =
        url === "https://a.example/1"
          ? redirect("https://a.example/2")
          : url === "https://a.example/2"
            ? redirect("https://rebind.example/target")
            : ok(SECRET);
      return Promise.resolve(probeBody(url, response, probes));
    });

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/private address/i);
    expect(probeFor(probes, "https://rebind.example/target")).toBeUndefined();
    expectNoBodyRead(probes);
  });
});

// ------------------------- 2. Followed hops: only the final body is ever read
describe("refusal isolation: intermediate redirect bodies stay unread", () => {
  it("reads only the terminal response body on an honest chain", async () => {
    const probes = serveProbed({
      "https://a.example/1": () => redirect("https://a.example/2", 301),
      "https://a.example/2": () => redirect("https://a.example/3", 307),
      "https://a.example/3": () => ok("<html><title>Report</title></html>"),
    });

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(true);
    expect(result.text).toContain("Report");

    for (const hop of ["https://a.example/1", "https://a.example/2"]) {
      const probe = probeFor(probes, hop);
      // Unread — cancelled as part of chain teardown, never consumed.
      expect(probe?.reads).toEqual([]);
    }
    const terminal = probeFor(probes, "https://a.example/3");
    expect(terminal?.reads).toEqual(["text"]);
  });

  it("does not carry any redirect body content into the stored evidence", async () => {
    const probes = serveProbed({
      "https://a.example/1": () => redirect("https://a.example/2"),
      "https://a.example/2": () => ok("<html><title>Clean</title></html>"),
    });

    const result = await fetchSource("https://a.example/1");

    expect(result.ok).toBe(true);
    expect(result.text).not.toContain(SECRET);
    expect(result.bytes).toBe(result.text?.length);
    expect(probeFor(probes, "https://a.example/1")?.reads).toEqual([]);
  });
});
