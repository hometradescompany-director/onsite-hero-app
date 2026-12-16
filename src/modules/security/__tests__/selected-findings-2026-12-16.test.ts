import { describe, expect, it } from "vitest";
import { parsePortalDeclineResult } from "@/modules/customer-portal/lib/portal-otp-response";
import { assertSingleReadStatement } from "@/modules/cloud/lib/console-query-shape";
import { redactUrlsForLog } from "@/modules/steward-research/lib/transport-latch";
import { describeSecretManagerBlocker } from "@/modules/secrets/provider-credentials/secret-manager-errors";
import { normalizeChatTurnCapture, type ChatTurnCaptureInput } from "@/modules/provenance-intake/chat-turn";
import { validateAndSanitizeFixtureInput } from "@/modules/tenancy/ingestion/import.functions";
import { bytesMatchImageMime } from "@/lib/mcp/tools/job-photo-helpers";

describe("declining a quote needs a verified code", () => {
  it("counts only an explicit declined result with a snapshot", () => {
    expect(parsePortalDeclineResult({ ok: true, status: "declined", snapshot_id: "s1" })).toEqual({ declined: true, snapshot_id: "s1" });
  });
  it("refuses wrong codes, accepted-shaped and malformed results", () => {
    for (const raw of [
      { ok: false, status: "invalid_code" }, { ok: false, status: "expired" }, { ok: false, status: "code_locked" },
      { ok: true, status: "accepted", snapshot_id: "s1" }, { ok: true, snapshot_id: "s1" }, { ok: true, status: "declined" }, null, "ok",
    ]) {
      expect(parsePortalDeclineResult(raw).declined).toBe(false);
    }
  });
});

describe("console dry run accepts one read statement only", () => {
  it("passes a single SELECT and trims a trailing semicolon", () => {
    expect(assertSingleReadStatement(" select 1; ")).toBe("select 1");
    expect(assertSingleReadStatement("WITH a AS (SELECT 1) SELECT * FROM a")).toMatch(/^WITH/);
  });
  it("refuses several statements and non-queries", () => {
    expect(() => assertSingleReadStatement("select 1; select 2")).toThrow(/one statement/);
    expect(() => assertSingleReadStatement("CALL proc()")).toThrow(/SELECT/);
    expect(() => assertSingleReadStatement("   ")).toThrow(/required/);
  });
});

describe("source links in diagnostics", () => {
  it("drops sign-in parts and query strings", () => {
    const out = redactUrlsForLog("dial 0B https://user:pw@example.test/a/b?token=SECRET#frag");
    expect(out).toBe("dial 0B https://example.test/a/b?[redacted]");
    expect(out).not.toMatch(/SECRET|pw@/);
  });
});

describe("credential save refusal text", () => {
  it("names neither the cloud project nor the secret location", () => {
    for (const failure of ["service_disabled", "permission_denied", "refused"] as const) {
      const text = describeSecretManagerBlocker(failure, { projectId: "proj-123", secretRef: "atlas-org-abc-openai" });
      expect(text).not.toMatch(/proj-123|atlas-org-abc-openai/);
    }
  });
});

describe("provenance capture keeps only contract fields", () => {
  it("drops extra fields at the top level and inside source", () => {
    const input = {
      source: {
        provider: "chatgpt", accountRef: "acct", conversationRef: "conv", messageRef: "msg",
        previousMessageRef: null, identityStanding: "source_native", injected: { any: "thing" },
      },
      role: "user", content: "hello", occurredAt: null, observedAt: "2026-12-16T00:00:00Z", extra: true,
    } as unknown as ChatTurnCaptureInput;
    const turn = normalizeChatTurnCapture(input);
    expect(Object.keys(turn).sort()).toEqual(["content", "observedAt", "occurredAt", "role", "source", "sourceTimeStanding"]);
    expect(Object.keys(turn.source).sort()).toEqual(
      ["accountRef", "conversationRef", "identityStanding", "messageRef", "previousMessageRef", "provider"],
    );
  });
});

describe("fixture relationships use listed columns only", () => {
  const base = (relationships: Record<string, string>) => ({
    payload: {
      fixture_id: "fx", source_name: "s", source_seed: "1", period_start: "2026-01-01", period_end: "2026-02-01",
      synthetic: true as const, business: { slug: "b", name: "B" },
      records: [{ type: "quote" as const, source_id: "Q-1", relationships, payload: { title: "T" } }],
    },
  });
  it("keeps a listed relationship", () => {
    expect(validateAndSanitizeFixtureInput(base({ customer_id: "C-1" })).payload.records[0]?.relationships).toEqual({ customer_id: "C-1" });
  });
  it("refuses an unlisted column", () => {
    expect(() => validateAndSanitizeFixtureInput(base({ organisation_id: "C-1" }))).toThrow(/not allowed/);
    expect(() => validateAndSanitizeFixtureInput(base({ created_by: "C-1" }))).toThrow(/not allowed/);
  });
});

describe("job photos must really be images", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  it("accepts matching bytes", () => {
    expect(bytesMatchImageMime(png, "image/png")).toBe(true);
    expect(bytesMatchImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")).toBe(true);
  });
  it("refuses other content under an image label", () => {
    expect(bytesMatchImageMime(new TextEncoder().encode("<html><script>"), "image/png")).toBe(false);
    expect(bytesMatchImageMime(png, "image/jpeg")).toBe(false);
    expect(bytesMatchImageMime(new TextEncoder().encode("%PDF-1.7 ...."), "image/webp")).toBe(false);
  });
});
