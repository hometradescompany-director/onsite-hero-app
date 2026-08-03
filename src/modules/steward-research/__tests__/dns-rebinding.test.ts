// Steward Research — DNS rebinding across redirects.
//
// The rebinding attack this suite defends: a hostname is admissible by name
// and answers with a public address while hop 1 is admitted, then answers with
// a private address by the time hop 2 is requested. No string-level rule can
// see that change, because the hostname never changes. The adapter therefore
// re-resolves the name at the moment each hop is admitted.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  resolveHostAddresses,
  assertHostResolvesPublic,
  isPrivateAddress,
  isIpLiteral,
  DOH_ENDPOINT,
} from "@/modules/steward-research/lib/fetch-adapter.server";
import { redirectHopEvents, REDIRECT_REFUSED_EVENT } from "@/modules/steward-research/lib/redirect-audit";

afterEach(() => {
  vi.restoreAllMocks();
});

const redirect = (location: string, status = 302) =>
  new Response(null, { status, headers: { location } });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

const dnsAnswer = (addresses: string[]) =>
  new Response(
    JSON.stringify({
      Status: 0,
      Answer: addresses.map((data) => ({ type: data.includes(":") ? 28 : 1, data })),
    }),
    { status: 200, headers: { "content-type": "application/dns-json" } },
  );

/**
 * Serve HTTP routes plus a scripted resolver.
 *
 * `dns` maps a hostname to a queue of answers: the first lookup for a host
 * shifts the first entry, the next lookup the next one. That is exactly how a
 * rebinding host behaves — same name, different address over time. The last
 * entry sticks so a stable host can be described with a single entry.
 */
function serve(
  routes: Record<string, () => Response>,
  dns: Record<string, string[][]> = {},
) {
  const requested: string[] = [];
  const lookups: string[] = [];
  const queues: Record<string, string[][]> = Object.fromEntries(
    Object.entries(dns).map(([host, answers]) => [host, [...answers]]),
  );

  vi.stubGlobal("fetch", (input: string) => {
    const url = String(input);
    if (url.startsWith(DOH_ENDPOINT)) {
      const host = new URL(url).searchParams.get("name") ?? "";
      const type = new URL(url).searchParams.get("type");
      if (type === "AAAA") return Promise.resolve(new Response("{}", { status: 200 }));
      lookups.push(host);
      const queue = queues[host];
      if (!queue?.length) return Promise.resolve(new Response("no answer", { status: 404 }));
      const answer = queue.length > 1 ? queue.shift()! : queue[0]!;
      return Promise.resolve(dnsAnswer(answer));
    }
    requested.push(url);
    const route = routes[url];
    return Promise.resolve(route ? route() : new Response("no route", { status: 404 }));
  });

  return { requested, lookups };
}

// ------------------------------------------------- 1. Address classification
describe("private address classification", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "192.168.0.5", "172.16.4.4", "172.31.255.255",
    "169.254.169.254", "0.0.0.0", "100.64.0.1",
    "::1", "::", "fc00::1", "fd12:3456::1", "fe80::1", "::ffff:127.0.0.1",
  ])("treats %s as private", (ip) => {
    expect(isPrivateAddress(ip)).toBe(true);
  });

  it.each(["8.8.8.8", "1.1.1.1", "203.0.113.10", "172.32.0.1", "192.169.0.1", "2001:4860:4860::8888"])(
    "treats %s as public",
    (ip) => {
      expect(isPrivateAddress(ip)).toBe(false);
    },
  );

  it("recognises IP literals versus names", () => {
    expect(isIpLiteral("127.0.0.1")).toBe(true);
    expect(isIpLiteral("::1")).toBe(true);
    expect(isIpLiteral("data.qld.gov.au")).toBe(false);
  });
});

// -------------------------------------------------------- 2. Resolver behaviour
describe("hop-time hostname resolution", () => {
  it("refuses a name that resolves to a private address", async () => {
    serve({}, { "evil.example": [["127.0.0.1"]] });
    await expect(assertHostResolvesPublic(new URL("https://evil.example/x")))
      .rejects.toThrow(/resolves to a private address \(127\.0\.0\.1\)/i);
  });

  it("refuses when any answer in a multi-address set is private", async () => {
    serve({}, { "mixed.example": [["93.184.216.34", "10.0.0.7"]] });
    await expect(assertHostResolvesPublic(new URL("https://mixed.example/x")))
      .rejects.toThrow(/private address \(10\.0\.0\.7\)/i);
  });

  it("admits a name that resolves public", async () => {
    serve({}, { "good.example": [["93.184.216.34"]] });
    await expect(assertHostResolvesPublic(new URL("https://good.example/x"))).resolves.toBeUndefined();
  });

  it("is inconclusive, not fatal, when the resolver is unavailable", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("network down")));
    const resolution = await resolveHostAddresses("good.example");
    expect(resolution.resolved).toBe(false);
    expect(resolution.addresses).toEqual([]);
    await expect(assertHostResolvesPublic(new URL("https://good.example/x"))).resolves.toBeUndefined();
  });

  it("checks IP literals without consulting the resolver", async () => {
    const { lookups } = serve({});
    await expect(assertHostResolvesPublic(new URL("http://10.0.0.1/x"))).rejects.toThrow(/private or internal/i);
    expect(lookups).toEqual([]);
  });
});

// --------------------------------------------- 3. Rebinding across a redirect
describe("DNS rebinding across redirects", () => {
  it("refuses hop 2 when the same hostname rebinds to a private address", async () => {
    // rebind.example is public for the origin lookup, private by the time the
    // redirect back to it is admitted.
    const { requested } = serve(
      {
        "https://rebind.example/start": () => redirect("https://rebind.example/inner"),
        "https://rebind.example/inner": () => ok(),
      },
      { "rebind.example": [["93.184.216.34"], ["127.0.0.1"]] },
    );

    const result = await fetchSource("https://rebind.example/start");

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/rebind\.example resolves to a private address \(127\.0\.0\.1\)/i);
    expect(result.hash).toBeNull();
    // The rebound hop was never requested.
    expect(requested).toEqual(["https://rebind.example/start"]);
  });

  it("refuses a cross-host redirect whose target name resolves private", async () => {
    const { requested } = serve(
      {
        "https://a.example/doc": () => redirect("https://looks-public.example/inner"),
        "https://looks-public.example/inner": () => ok(),
      },
      {
        "a.example": [["93.184.216.34"]],
        "looks-public.example": [["169.254.169.254"]],
      },
    );

    const result = await fetchSource("https://a.example/doc");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/private address \(169\.254\.169\.254\)/i);
    expect(requested).toEqual(["https://a.example/doc"]);
  });

  it("records the rebound hop as a refusal with the hop URL and reason", async () => {
    serve(
      {
        "https://a.example/doc": () => redirect("https://rebind.example/inner"),
      },
      {
        "a.example": [["93.184.216.34"]],
        "rebind.example": [["10.0.0.9"]],
      },
    );

    const result = await fetchSource("https://a.example/doc");
    expect(result.hops).toHaveLength(1);
    expect(result.hops[0]).toMatchObject({
      from: "https://a.example/doc",
      to: "https://rebind.example/inner",
      outcome: "refused",
    });
    expect(result.hops[0]!.reason).toMatch(/private address \(10\.0\.0\.9\)/i);

    const events = redirectHopEvents("mission-1", "https://a.example/doc", result.hops);
    expect(events).toHaveLength(1);
    expect(events[0]!.name).toBe(REDIRECT_REFUSED_EVENT);
    expect(events[0]!.payload).toMatchObject({ to: "https://rebind.example/inner" });
  });

  it("refuses the origin itself when its name resolves private", async () => {
    const { requested } = serve(
      { "https://evil.example/x": () => ok() },
      { "evil.example": [["127.0.0.1"]] },
    );
    const result = await fetchSource("https://evil.example/x");
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/private address/i);
    expect(requested).toEqual([]);
  });

  it("re-resolves on every hop rather than trusting the first answer", async () => {
    const { lookups } = serve(
      {
        "https://a.example/1": () => redirect("https://a.example/2"),
        "https://a.example/2": () => redirect("https://b.example/3"),
        "https://b.example/3": () => ok(),
      },
      { "a.example": [["93.184.216.34"]], "b.example": [["93.184.216.35"]] },
    );

    const result = await fetchSource("https://a.example/1");
    expect(result.ok).toBe(true);
    // Origin + one lookup per admitted hop.
    expect(lookups).toEqual(["a.example", "a.example", "b.example"]);
  });

  it("still completes an honest chain whose names stay public", async () => {
    serve(
      {
        "https://a.example/start": () => redirect("https://b.example/final", 301),
        "https://b.example/final": () => ok(),
      },
      { "a.example": [["93.184.216.34"]], "b.example": [["93.184.216.35"]] },
    );
    const result = await fetchSource("https://a.example/start");
    expect(result.ok).toBe(true);
    expect(result.finalUrl).toBe("https://b.example/final");
    expect(result.hops).toHaveLength(1);
    expect(result.hops[0]!.outcome).toBe("followed");
  });
});
