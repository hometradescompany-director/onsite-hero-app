// Structured refusal diagnostics — code, stage and dedup key.
//
// The prose reason may be reworded at any time; these assertions pin the
// machine-readable contract that tests, logs and alert rules depend on.
import { describe, it, expect } from "vitest";
import {
  RetrievalRefusedError,
  refusalDedupKey,
  assertSafeUrl,
  resolveRedirectTarget,
  isRetrievalRefusal,
  type RefusalCode,
  type RefusalStage,
} from "../lib/fetch-adapter.server";

function caught(fn: () => unknown): RetrievalRefusedError {
  try {
    fn();
  } catch (e) {
    if (isRetrievalRefusal(e)) return e;
    throw e;
  }
  throw new Error("expected a refusal");
}

describe("RetrievalRefusedError diagnostics", () => {
  it("exposes code, stage, url and dedupKey as fields", () => {
    const err = new RetrievalRefusedError("nope", "https://a.example/x", "private_host", "dns_resolution");
    expect(err.code).toBe("private_host");
    expect(err.stage).toBe("dns_resolution");
    expect(err.dedupKey).toBe("private_host@dns_resolution#https://a.example/x");
  });

  it("returns a serialisable diagnostics record", () => {
    const err = new RetrievalRefusedError("nope", "https://a.example/x", "redirect_loop", "redirect_admission");
    expect(JSON.parse(JSON.stringify(err.diagnostics))).toEqual({
      code: "redirect_loop",
      stage: "redirect_admission",
      reason: "nope",
      url: "https://a.example/x",
      hopIndex: null,
      chainDepth: 0,
      dedupKey: err.dedupKey,
    });
  });

  it("defaults to a transport refusal when nothing more specific is known", () => {
    const err = new RetrievalRefusedError("boom");
    expect(err.code).toBe("transport_error");
    expect(err.stage).toBe("transport");
    expect(err.dedupKey).toBe("transport_error@transport#unknown");
  });

  it("re-attributes to a hop URL without losing code or stage", () => {
    const err = new RetrievalRefusedError("nope", null, "redirect_downgrade", "redirect_resolution");
    const moved = err.withUrl("https://b.example/y");
    expect(moved.code).toBe(err.code);
    expect(moved.stage).toBe(err.stage);
    expect(moved.url).toBe("https://b.example/y");
    expect(moved.dedupKey).not.toBe(err.dedupKey);
    expect(err.withUrl(null)).toBe(err);
  });

  it("keeps the message and reason in agreement", () => {
    const err = new RetrievalRefusedError("a reason", null, "invalid_url", "url_admission");
    expect(err.message).toBe(err.reason);
  });
});

describe("refusalDedupKey", () => {
  it("collapses query strings and fragments to one operational fact", () => {
    const a = refusalDedupKey("private_host", "url_admission", "https://x.example/p?a=1#f");
    const b = refusalDedupKey("private_host", "url_admission", "https://x.example/p?a=2");
    expect(a).toBe(b);
  });

  it("separates different codes, stages and targets", () => {
    const base = refusalDedupKey("private_host", "url_admission", "https://x.example/p");
    expect(refusalDedupKey("redirect_loop", "url_admission", "https://x.example/p")).not.toBe(base);
    expect(refusalDedupKey("private_host", "dns_resolution", "https://x.example/p")).not.toBe(base);
    expect(refusalDedupKey("private_host", "url_admission", "https://y.example/p")).not.toBe(base);
  });

  it("falls back to the raw string for unparseable URLs", () => {
    expect(refusalDedupKey("invalid_url", "url_admission", "not a url")).toContain("not a url");
  });

  it("is stable across repeated calls", () => {
    const k = () => refusalDedupKey("dns_private_address", "dns_resolution", "https://x.example/a/");
    expect(k()).toBe(k());
  });
});

describe("assertSafeUrl diagnostics", () => {
  const cases: Array<[string, RefusalCode]> = [
    ["not a url", "invalid_url"],
    ["ftp://files.example/x", "unsupported_scheme"],
    ["http://localhost/x", "private_host"],
    ["http://127.0.0.1/x", "private_host"],
    ["http://10.0.0.5/x", "private_host"],
    ["http://box.internal/x", "private_host"],
  ];

  it.each(cases)("classifies %s as %s at url_admission", (raw, code) => {
    const err = caught(() => assertSafeUrl(raw));
    expect(err.code).toBe(code);
    expect(err.stage).toBe<RefusalStage>("url_admission");
    expect(err.url).toBe(raw);
    expect(err.dedupKey.startsWith(`${code}@url_admission#`)).toBe(true);
  });
});

describe("resolveRedirectTarget diagnostics", () => {
  const from = new URL("https://ok.example/start");

  it("codes a missing Location header", () => {
    const err = caught(() => resolveRedirectTarget(from, null));
    expect(err.code).toBe("redirect_no_location");
    expect(err.stage).toBe("redirect_resolution");
  });

  it("codes an unparseable Location", () => {
    const err = caught(() => resolveRedirectTarget(from, "http://["));
    expect(err.code).toBe("redirect_invalid_location");
    expect(err.stage).toBe("redirect_resolution");
  });

  it("codes an https to http downgrade", () => {
    const err = caught(() => resolveRedirectTarget(from, "http://ok.example/next"));
    expect(err.code).toBe("redirect_downgrade");
    expect(err.stage).toBe("redirect_resolution");
    expect(err.url).toBe("http://ok.example/next");
  });

  it("re-stages an inherited admission refusal without changing its code", () => {
    const err = caught(() => resolveRedirectTarget(from, "https://127.0.0.1/next"));
    expect(err.code).toBe("private_host");
    expect(err.stage).toBe("redirect_resolution");
  });
});
