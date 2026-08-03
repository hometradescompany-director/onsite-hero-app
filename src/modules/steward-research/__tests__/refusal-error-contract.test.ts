// Steward Research — refusal error contract tests.
//
// A refusal must be recognisable without string matching. Every refusal — at
// the origin or at any redirect hop, under any redirect status — is a
// `RetrievalRefusedError`, and that same instance becomes the AbortController's
// abort reason. Downstream callers therefore see one consistent shape:
//   * `result.refused === true` with `result.error === error.reason`, or
//   * a thrown `RetrievalRefusedError` for an inadmissible origin.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  fetchSource,
  assertSafeUrl,
  assertHostResolvesPublic,
  resolveRedirectTarget,
  isRetrievalRefusal,
  RetrievalRefusedError,
  MAX_REDIRECTS,
} from "@/modules/steward-research/lib/fetch-adapter.server";

afterEach(() => {
  vi.restoreAllMocks();
});

const REDIRECT_STATUSES = [301, 302, 303, 307, 308] as const;

const redirect = (location: string, status: number) =>
  new Response("<html>redirecting</html>", {
    status,
    headers: { location, "content-type": "text/html" },
  });

const ok = () =>
  new Response("<html><title>Report</title></html>", {
    status: 200,
    headers: { "content-type": "text/html" },
  });

interface Served {
  /** Retrieval URLs requested, in order. */
  calls: string[];
  /** Signals handed to each retrieval request. */
  signals: AbortSignal[];
}

/** Serve a scripted chain; DoH answers are configurable per hostname. */
function serve(
  routes: Record<string, () => Response>,
  resolves: Record<string, string[]> = {},
): Served {
  const served: Served = { calls: [], signals: [] };
  vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) {
      const name = new URL(url).searchParams.get("name") ?? "";
      const answers = resolves[name];
      if (!answers) return Promise.resolve(new Response("no answer", { status: 404 }));
      return Promise.resolve(
        new Response(
          JSON.stringify({ Answer: answers.map((data) => ({ type: 1, data })) }),
          { status: 200, headers: { "content-type": "application/dns-json" } },
        ),
      );
    }
    served.calls.push(url);
    if (init?.signal) served.signals.push(init.signal as AbortSignal);
    const route = routes[url];
    if (!route) return Promise.resolve(new Response("no route", { status: 404 }));
    return Promise.resolve(route());
  });
  return served;
}

describe("refusal error type", () => {
  it("is a RetrievalRefusedError carrying reason and message in agreement", () => {
    let thrown: unknown;
    try {
      assertSafeUrl("http://127.0.0.1/secret");
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(RetrievalRefusedError);
    expect(thrown).toBeInstanceOf(Error);
    const err = thrown as RetrievalRefusedError;
    expect(err.name).toBe("RetrievalRefusedError");
    expect(err.reason).toBe(err.message);
    expect(err.url).toBe("http://127.0.0.1/secret");
    expect(isRetrievalRefusal(err)).toBe(true);
  });

  it("classifies every origin-level guard failure as a refusal", () => {
    for (const raw of ["not-a-url", "file:///etc/passwd", "http://10.0.0.5/", "https://svc.internal/"]) {
      expect(() => assertSafeUrl(raw)).toThrow(RetrievalRefusedError);
    }
  });

  it("classifies every redirect-resolution failure as a refusal", () => {
    const from = new URL("https://example.org/a");
    const cases: Array<string | null> = [null, "   ", "https://[bad", "http://example.org/b", "http://127.0.0.1/b"];
    for (const location of cases) {
      let thrown: unknown;
      try {
        resolveRedirectTarget(from, location);
      } catch (err) {
        thrown = err;
      }
      expect(isRetrievalRefusal(thrown)).toBe(true);
      expect((thrown as RetrievalRefusedError).reason).toEqual(expect.any(String));
    }
  });

  it("classifies a rebinding resolution failure as a refusal with the hop url", async () => {
    serve({}, { "rebind.example": ["127.0.0.1"] });
    let thrown: unknown;
    try {
      await assertHostResolvesPublic(new URL("https://rebind.example/x"));
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(RetrievalRefusedError);
    expect((thrown as RetrievalRefusedError).url).toBe("https://rebind.example/x");
    expect((thrown as RetrievalRefusedError).reason).toContain("127.0.0.1");
  });

  it("does not classify an ordinary transport error as a refusal", async () => {
    vi.stubGlobal("fetch", (input: string) => {
      if (String(input).startsWith("https://dns.google/resolve")) {
        return Promise.resolve(new Response("no answer", { status: 404 }));
      }
      return Promise.reject(new Error("socket hang up"));
    });
    const result = await fetchSource("https://example.org/a");
    expect(result.ok).toBe(false);
    expect(result.refused).toBe(false);
    expect(result.error).toBe("socket hang up");
  });
});

describe("abort reason is the refusal", () => {
  it.each(REDIRECT_STATUSES)(
    "aborts with the refusal instance when a %i hop targets a private host",
    async (status) => {
      const served = serve({
        "https://example.org/a": () => redirect("http://127.0.0.1/admin", status),
      });
      const result = await fetchSource("https://example.org/a");

      expect(result.ok).toBe(false);
      expect(result.refused).toBe(true);
      expect(served.calls).toEqual(["https://example.org/a"]);

      const signal = served.signals[0]!;
      expect(signal.aborted).toBe(true);
      expect(signal.reason).toBeInstanceOf(RetrievalRefusedError);
      expect(isRetrievalRefusal(signal.reason)).toBe(true);
      // The signal and the returned result agree on why we stopped.
      expect((signal.reason as RetrievalRefusedError).reason).toBe(result.error);
    },
  );

  it.each(REDIRECT_STATUSES)(
    "reports an identical refusal reason for a %i loop regardless of status",
    async (status) => {
      const served = serve({
        "https://example.org/a": () => redirect("https://example.org/a", status),
      });
      const result = await fetchSource("https://example.org/a");
      expect(result.refused).toBe(true);
      expect(result.error).toBe("Refused: redirect loop detected.");
      expect((served.signals[0]!.reason as RetrievalRefusedError).reason).toBe(result.error);
    },
  );

  it.each(REDIRECT_STATUSES)(
    "attributes the refusing hop url on the error for a %i downgrade",
    async (status) => {
      const served = serve({
        "https://example.org/a": () => redirect("http://example.org/b", status),
      });
      const result = await fetchSource("https://example.org/a");
      expect(result.error).toBe("Refused: redirect downgrades https to http.");
      const reason = served.signals[0]!.reason as RetrievalRefusedError;
      expect(reason.url).toBe("https://example.org/a");
    },
  );

  it("shares one abort reason across every hop signal of a refused chain", async () => {
    const served = serve({
      "https://example.org/a": () => redirect("https://example.org/b", 302),
      "https://example.org/b": () => redirect("http://169.254.169.254/latest", 307),
    });
    const result = await fetchSource("https://example.org/a");

    expect(result.refused).toBe(true);
    expect(served.signals).toHaveLength(2);
    const reasons = new Set(served.signals.map((s) => s.reason));
    expect(reasons.size).toBe(1);
    expect([...reasons][0]).toBeInstanceOf(RetrievalRefusedError);
    expect(served.signals.every((s) => s.aborted)).toBe(true);
  });

  it("aborts with a refusal when the hop budget is exhausted", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECTS + 1; i++) {
      routes[`https://example.org/${i}`] = () => redirect(`https://example.org/${i + 1}`, 302);
    }
    const served = serve(routes);
    const result = await fetchSource("https://example.org/0");

    expect(result.refused).toBe(true);
    expect(result.error).toBe(`Refused: more than ${MAX_REDIRECTS} redirects.`);
    expect((served.signals.at(-1)!.reason as RetrievalRefusedError).reason).toBe(result.error);
  });

  it("leaves the signal unaborted and refused unset on an honest chain", async () => {
    const served = serve({
      "https://example.org/a": () => redirect("https://example.org/b", 308),
      "https://example.org/b": ok,
    });
    const result = await fetchSource("https://example.org/a");

    expect(result.ok).toBe(true);
    expect(result.refused).toBeUndefined();
    expect(result.error).toBeUndefined();
    expect(served.signals.every((s) => !s.aborted)).toBe(true);
  });
});

describe("downstream callers receive the refusal reliably", () => {
  it.each(REDIRECT_STATUSES)(
    "returns a resolved result (never a rejection) for a refused %i hop",
    async (status) => {
      serve({
        "https://example.org/a": () => redirect("https://svc.internal/x", status),
      });
      // A caller may await without a try/catch: refusals are values here.
      const result = await fetchSource("https://example.org/a");
      expect(result).toMatchObject({
        ok: false,
        status: null,
        text: null,
        hash: null,
        finalUrl: null,
        refused: true,
      });
      expect(result.error).toBe("Refused: private or internal hosts cannot be retrieved.");
      expect(result.hops).toHaveLength(1);
      expect(result.hops[0]).toMatchObject({ outcome: "refused", status });
    },
  );

  it("throws the refusal type for an inadmissible origin so callers can branch on it", async () => {
    serve({});
    await expect(fetchSource("http://192.168.1.1/")).rejects.toBeInstanceOf(
      RetrievalRefusedError,
    );
    await expect(fetchSource("gopher://example.org/")).rejects.toSatisfy(isRetrievalRefusal);
  });

  it("keeps result.error and the hop reason identical for every redirect status", async () => {
    for (const status of REDIRECT_STATUSES) {
      serve({ "https://example.org/a": () => redirect("http://10.1.1.1/x", status) });
      const result = await fetchSource("https://example.org/a");
      expect(result.hops[0]!.reason).toBe(result.error);
      expect(result.refused).toBe(true);
      vi.restoreAllMocks();
    }
  });
});
