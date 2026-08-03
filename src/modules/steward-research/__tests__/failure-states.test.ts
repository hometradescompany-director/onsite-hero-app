// Steward Research — failure-state tests.
//
// Every case here asserts a REFUSAL: the system must fail loudly and record
// nothing rather than preserve unverifiable or duplicated evidence.
import { describe, it, expect, vi, afterEach } from "vitest";

import {
  assertSafeUrl, fetchSource, extractTitle,
} from "@/modules/steward-research/lib/fetch-adapter.server";
import {
  assessEligibility, classifyFormat, detectLicense,
} from "@/modules/steward-research/lib/eligibility";
import {
  assertRunActive, isProhibitedPromotion, resolveIdentity, normaliseAlias,
  type AliasRecord,
} from "@/modules/steward-research/lib/guards";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

// ---------------------------------------------------------------- 1. Invalid URL
describe("failure: invalid URL", () => {
  it("refuses text that is not a URL", () => {
    expect(() => assertSafeUrl("not a url")).toThrow(/valid URL/i);
  });

  it("refuses non-http schemes", () => {
    expect(() => assertSafeUrl("file:///etc/passwd")).toThrow(/http and https/i);
    expect(() => assertSafeUrl("ftp://example.com/report.pdf")).toThrow(/http and https/i);
  });

  it.each([
    "http://localhost:8080/admin",
    "http://127.0.0.1/",
    "http://10.1.2.3/internal",
    "http://192.168.0.5/",
    "http://169.254.169.254/latest/meta-data/",
    "http://172.16.4.4/",
    "http://vault.internal/secret",
  ])("refuses private or internal host %s", (url) => {
    expect(() => assertSafeUrl(url)).toThrow(/private or internal/i);
  });

  it("admits an ordinary public https URL", () => {
    expect(assertSafeUrl("https://data.qld.gov.au/report").hostname).toBe("data.qld.gov.au");
  });
});

// ------------------------------------------------------------------- 2. Timeout
describe("failure: retrieval timeout", () => {
  it("returns an unsuccessful result with no fingerprint when the fetch aborts", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.reject(Object.assign(new Error("The operation was aborted."), { name: "AbortError" })),
    );
    const result = await fetchSource("https://slow.example/report");
    expect(result.ok).toBe(false);
    expect(result.hash).toBeNull();
    expect(result.text).toBeNull();
    expect(result.error).toMatch(/abort/i);
  });

  it("aborts rather than hanging past the adapter timeout budget", async () => {
    vi.stubGlobal("fetch", (_u: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
        );
      }),
    );
    vi.useFakeTimers();
    const pending = fetchSource("https://hang.example/report");
    await vi.advanceTimersByTimeAsync(20_000);
    const result = await pending;
    expect(result.ok).toBe(false);
    expect(result.hash).toBeNull();
  });
});

// ------------------------------------------------------- 3. Malformed response
describe("failure: malformed or ineligible response", () => {
  const res = (body: string, headers: Record<string, string>, status = 200) =>
    new Response(body, { status, headers });

  it("refuses a binary payload as ineligible evidence", () => {
    const verdict = assessEligibility({
      contentType: "application/octet-stream",
      url: "https://example.org/blob",
      body: "\u0000\u0001\u0002",
    });
    expect(verdict.eligibility).toBe("ineligible");
    expect(verdict.formatEligible).toBe(false);
  });

  it("refuses a PDF because it cannot be text-fingerprinted", () => {
    const verdict = assessEligibility({ contentType: "application/pdf", url: "https://example.org/a.pdf" });
    expect(verdict.eligibility).toBe("ineligible");
    expect(verdict.reason).toMatch(/PDF/);
  });

  it("falls back to path inspection when the content type is missing", () => {
    expect(classifyFormat(null, "https://example.org/data.csv")).toBe("csv");
    expect(classifyFormat(null, "https://example.org/thing.bin")).toBe("unknown");
  });

  it("returns no title from malformed markup rather than throwing", () => {
    expect(extractTitle("<html><title>unterminated")).toBeNull();
    expect(extractTitle("")).toBeNull();
    expect(extractTitle(null)).toBeNull();
  });

  it("treats an undeclared licence as restricted, never silently eligible", () => {
    const verdict = assessEligibility({
      contentType: "text/html",
      url: "https://example.org/page",
      body: "<html><body>no licence here</body></html>",
    });
    expect(verdict.eligibility).toBe("restricted");
    expect(verdict.license.id).toBeNull();
  });

  it("accepts a declared open licence", () => {
    const verdict = assessEligibility({
      contentType: "text/html",
      url: "https://example.org/page",
      body: '<link rel="license" href="https://creativecommons.org/licenses/by/4.0/">',
    });
    expect(verdict.eligibility).toBe("eligible");
    expect(verdict.license.id).toBe("cc-by-4.0");
  });

  it("reads a licence from the HTTP Link header", () => {
    const found = detectLicense({
      linkHeader: '<https://creativecommons.org/publicdomain/zero/1.0/>; rel="license"',
    });
    expect(found.id).toBe("cc0-1.0");
    expect(found.detectedFrom).toBe("http-link");
  });

  it("hashes a truncated body deterministically for oversized responses", async () => {
    const huge = "a".repeat(3_000_000);
    vi.stubGlobal("fetch", () => Promise.resolve(res(huge, { "content-type": "text/plain" })));
    const first = await fetchSource("https://big.example/data.txt");
    const second = await fetchSource("https://big.example/data.txt");
    expect(first.bytes).toBe(2_000_000);
    expect(first.hash).toEqual(second.hash);
  });
});

// ---------------------------------------------------------- 4. Duplicate identity
describe("failure: duplicate identity", () => {
  const rows: AliasRecord[] = [
    { entity_id: "id-1", value: { missionId: "m1", alias: "Energex", normalised: "energex", label: "Energex" } },
    { entity_id: "id-2", value: { missionId: "m2", alias: "Seqwater", normalised: "seqwater", label: "Seqwater" } },
  ];

  it("collapses case and whitespace variants onto the existing identity", () => {
    for (const variant of ["Energex", " energex ", "ENERGEX", "Energ ex".replace(" ", "")]) {
      const r = resolveIdentity(rows, "m1", variant);
      expect(r.reason).toBe("alias_match");
      expect(r.identityId).toBe("id-1");
    }
  });

  it("attaches a new alias to a known label instead of forking an identity", () => {
    const r = resolveIdentity(rows, "m1", "Energex Ltd", "Energex");
    expect(r.reason).toBe("label_match");
    expect(r.identityId).toBe("id-1");
  });

  it("does not leak identities across missions", () => {
    const r = resolveIdentity(rows, "m1", "Seqwater");
    expect(r.reason).toBe("new");
    expect(r.identityId).toBeNull();
  });

  it("normalises internal whitespace runs", () => {
    expect(normaliseAlias("  South   East  Water ")).toBe("south east water");
  });
});

// ------------------------------------------------- 5. Pause / resume after refresh
describe("failure: acting on a paused run", () => {
  it("refuses retrieval while paused", () => {
    expect(() => assertRunActive({ paused: true }, "Resume before retrieving sources."))
      .toThrow(/paused.*Resume before retrieving sources/i);
  });

  it("refuses promotion review while paused", () => {
    expect(() => assertRunActive({ paused: true }, "Promotion review is blocked."))
      .toThrow(/Promotion review is blocked/);
  });

  it("permits action once resumed — the guard reads persisted state, not memory", () => {
    // Simulates a page refresh: the run row is re-read from the database.
    const rehydrated = JSON.parse(JSON.stringify({ paused: false }));
    expect(() => assertRunActive(rehydrated, "Resume before retrieving sources.")).not.toThrow();
  });

  it("treats a missing run as active rather than crashing", () => {
    expect(() => assertRunActive(null, "x")).not.toThrow();
    expect(() => assertRunActive({ paused: null }, "x")).not.toThrow();
  });
});

// ------------------------------------------------- 6. Unauthorised promotion attempt
describe("failure: unauthorised promotion", () => {
  it.each(["doctrine", "Doctrine", " CONSTITUTION ", "primitive"])(
    "refuses to promote %s",
    (type) => expect(isProhibitedPromotion(type)).toBe(true),
  );

  it("permits ordinary candidate types", () => {
    for (const t of ["registry", "relationship", "claim_set", "capability", "unknown"]) {
      expect(isProhibitedPromotion(t)).toBe(false);
    }
  });
});
