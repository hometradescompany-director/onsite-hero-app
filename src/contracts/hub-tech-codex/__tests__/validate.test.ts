import { describe, expect, it } from "vitest";
import { CODEX_DOCUMENT_TEMPLATE, canonicalJson, contentHash, validateCodexDocumentBody } from "../validate";

describe("codex document validation", () => {
  it("accepts the shipped example", () => {
    expect(validateCodexDocumentBody(CODEX_DOCUMENT_TEMPLATE).ok).toBe(true);
  });

  it("refuses any authority grant with a plain reason", () => {
    const r = validateCodexDocumentBody({ ...CODEX_DOCUMENT_TEMPLATE, grants_authority: true });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/never grants authority/);
  });

  it("refuses unknown source kinds and keeps every reason", () => {
    const r = validateCodexDocumentBody({
      ...CODEX_DOCUMENT_TEMPLATE,
      subject_refs: ["person.jane"],
      danger_gate: { ...CODEX_DOCUMENT_TEMPLATE.danger_gate, source_kind: "mystery_orb" },
    });
    expect(r.ok).toBe(false);
    expect(r.reasons.length).toBeGreaterThanOrEqual(2);
  });

  it("refuses non-object input", () => {
    expect(validateCodexDocumentBody([1, 2]).ok).toBe(false);
    expect(validateCodexDocumentBody(null).ok).toBe(false);
  });

  it("hashes identical documents identically regardless of key order", async () => {
    const reordered = Object.fromEntries(Object.entries(CODEX_DOCUMENT_TEMPLATE).reverse());
    expect(canonicalJson(reordered)).toBe(canonicalJson(CODEX_DOCUMENT_TEMPLATE));
    expect(await contentHash(reordered)).toBe(await contentHash(CODEX_DOCUMENT_TEMPLATE));
  });
});
