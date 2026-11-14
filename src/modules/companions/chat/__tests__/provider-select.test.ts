import { describe, expect, it } from "vitest";
import { selectChatProvider, sanitizeProviderError, shouldExtractFacts, DEFAULT_OPENAI_CHAT_MODEL } from "../provider-select.server";

const ready = (value: string | null, state = "ready") => async () => ({ value, state });

describe("chat provider selection", () => {
  it("uses OpenAI when the key resolves", async () => {
    const s = await selectChatProvider({ resolveOpenAi: ready("sk-x"), lovableKey: "lk", model: undefined });
    expect(s).toMatchObject({ kind: "openai", model: DEFAULT_OPENAI_CHAT_MODEL });
    expect(DEFAULT_OPENAI_CHAT_MODEL).toBe("gpt-6.1-sol");
  });
  it("honours a server-side model override", async () => {
    const s = await selectChatProvider({ resolveOpenAi: ready("sk-x"), lovableKey: undefined, model: "gpt-custom" });
    expect(s).toMatchObject({ kind: "openai", model: "gpt-custom" });
  });
  it("keeps the gateway path when OpenAI is absent", async () => {
    const s = await selectChatProvider({ resolveOpenAi: ready(null, "external_required"), lovableKey: "lk", model: undefined });
    expect(s).toMatchObject({ kind: "gateway", model: "google/gemini-3-flash-preview" });
  });
  it("reports unavailable when neither exists", async () => {
    const s = await selectChatProvider({ resolveOpenAi: ready(null, "external_required"), lovableKey: undefined, model: undefined });
    expect(s.kind).toBe("unavailable");
  });
  it("does not fall back when the OpenAI lookup is denied", async () => {
    const s = await selectChatProvider({ resolveOpenAi: ready(null, "permission_denied"), lovableKey: "lk", model: undefined });
    expect(s.kind).toBe("unavailable");
  });
});

describe("provider errors", () => {
  it("never leak raw messages or keys", () => {
    const e = Object.assign(new Error("Incorrect API key provided: sk-abc123"), { statusCode: 401 });
    expect(sanitizeProviderError(e)).toBe("The chat provider rejected Atlas's credentials. An owner needs to check the OpenAI key.");
    expect(sanitizeProviderError(Object.assign(new Error("x"), { statusCode: 429 }))).toMatch(/busy/);
    expect(sanitizeProviderError(new Error("sk-secret"))).not.toContain("sk-");
  });
});

describe("memory extraction", () => {
  it("runs only with the Lovable gateway key, even in OpenAI mode", () => {
    expect(shouldExtractFacts({ signedIn: true, lovableKey: undefined })).toBe(false);
    expect(shouldExtractFacts({ signedIn: true, lovableKey: "lk" })).toBe(true);
    expect(shouldExtractFacts({ signedIn: false, lovableKey: "lk" })).toBe(false);
  });
});
