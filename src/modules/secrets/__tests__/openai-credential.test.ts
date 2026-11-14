import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { descriptor } from "../registry";
import { resolveSecret, SECRET_MANAGER_NAMES } from "../resolver.server";
import { saveOpenAiCredential, OPENAI_SECRET_MANAGER_NAME } from "../openai-credential.server";
import { containsSecretValue } from "../receipts";

const FAKE = "sk-test-" + "x".repeat(40);
const saved: Record<string, string | undefined> = {};
const KEYS = ["OPENAI_API_KEY", "K_SERVICE", "GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON", "GOOGLE_CLOUD_PLATFORM_API_KEY", "LOVABLE_API_KEY"];
beforeEach(() => { for (const k of KEYS) { saved[k] = process.env[k]; delete process.env[k]; } });
afterEach(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });

const enc = (s: string) => new TextEncoder().encode(s);
const cloud = () => { process.env["GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON"] = "{}"; };

describe("OPENAI_API_KEY descriptor", () => {
  it("is provider_external and never derived", () => {
    expect(descriptor("OPENAI_API_KEY")?.class).toBe("provider_external");
    expect(SECRET_MANAGER_NAMES["OPENAI_API_KEY"]).toBe("atlas-openai-api-key");
    expect(Object.keys(SECRET_MANAGER_NAMES)).toEqual(["OPENAI_API_KEY"]);
  });
});

describe("resolver Secret Manager mapping", () => {
  it("explicit env wins over Secret Manager", async () => {
    process.env["OPENAI_API_KEY"] = FAKE; cloud();
    let called = false;
    const r = await resolveSecret("OPENAI_API_KEY", { secretManagerReader: async () => { called = true; return enc("other"); } });
    expect(r.value).toBe(FAKE); expect(r.receipt.source).toBe("external_env"); expect(called).toBe(false);
  });
  it("reads the mapped Secret Manager name", async () => {
    cloud(); let asked = "";
    const r = await resolveSecret("OPENAI_API_KEY", { secretManagerReader: async (n) => { asked = n; return enc(FAKE); } });
    expect(asked).toBe("atlas-openai-api-key");
    expect(r.value).toBe(FAKE); expect(r.receipt.source).toBe("secret_manager"); expect(r.receipt.state).toBe("ready");
    expect(containsSecretValue(r.receipt, FAKE)).toBe(false);
  });
  it("missing in Secret Manager is external_required", async () => {
    cloud();
    const r = await resolveSecret("OPENAI_API_KEY", { secretManagerReader: async () => null });
    expect(r.value).toBeNull(); expect(r.receipt.state).toBe("external_required");
  });
  it("403 is permission_denied", async () => {
    cloud();
    const r = await resolveSecret("OPENAI_API_KEY", { secretManagerReader: async () => { throw Object.assign(new Error("denied"), { code: "permission_denied" }); } });
    expect(r.value).toBeNull(); expect(r.receipt.state).toBe("permission_denied");
  });
  it("no cloud identity is cloud_identity_missing", async () => {
    const r = await resolveSecret("OPENAI_API_KEY", { secretManagerReader: async () => enc(FAKE) });
    expect(r.value).toBeNull(); expect(r.receipt.state).toBe("cloud_identity_missing");
  });
  it("unmapped descriptors never touch Secret Manager", async () => {
    cloud(); let called = false;
    await resolveSecret("RESEND_API_KEY", { secretManagerReader: async () => { called = true; return enc("v"); } });
    expect(called).toBe(false);
  });
});

describe("saving the OpenAI key", () => {
  it("refuses non-admins without writing", async () => {
    cloud(); let wrote = false;
    await expect(saveOpenAiCredential(FAKE, {
      authorize: async () => { throw new Error("Forbidden: admin or owner role required for cloud integrations."); },
      write: async () => { wrote = true; },
    })).rejects.toThrow(/Forbidden/);
    expect(wrote).toBe(false);
  });
  it("writes only the fixed name and returns no value", async () => {
    cloud(); let name = ""; let bytes: Uint8Array = new Uint8Array();
    const out = await saveOpenAiCredential(FAKE, { authorize: async () => {}, write: async (n, b) => { name = n; bytes = b; } });
    expect(name).toBe(OPENAI_SECRET_MANAGER_NAME);
    expect(new TextDecoder().decode(bytes)).toBe(FAKE);
    expect(JSON.stringify(out)).not.toContain(FAKE);
    expect(out.saved).toBe(true);
  });
  it("rejects malformed values without echoing them", async () => {
    cloud();
    await expect(saveOpenAiCredential("not a key", { authorize: async () => {}, write: async () => {} }))
      .rejects.toThrow(/^That doesn't look like an OpenAI key\.$/);
  });
  it("write failures are sanitised", async () => {
    cloud();
    await expect(saveOpenAiCredential(FAKE, { authorize: async () => {}, write: async () => { throw new Error(`boom ${FAKE}`); } }))
      .rejects.toThrow(/^Atlas could not save the key/);
  });
  it("no cloud identity is a clear blocker", async () => {
    await expect(saveOpenAiCredential(FAKE, { authorize: async () => {}, write: async () => {} }))
      .rejects.toThrow(/GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON/);
  });
});

describe("connector-gateway identity and audit", () => {
  const gw = () => { process.env["GOOGLE_CLOUD_PLATFORM_API_KEY"] = "conn"; process.env["LOVABLE_API_KEY"] = "lov"; };
  it("linked Google Cloud connector counts as a cloud identity", async () => {
    gw();
    const r = await resolveSecret("OPENAI_API_KEY", { secretManagerReader: async () => enc(FAKE) });
    expect(r.receipt.state).toBe("ready");
  });
  it("records who saved the key, never the value", async () => {
    gw(); const audits: unknown[] = [];
    await saveOpenAiCredential(FAKE, { authorize: async () => {}, write: async () => {}, audit: async (a) => { audits.push(a); } });
    expect(audits).toHaveLength(1);
    expect(JSON.stringify(audits)).not.toContain(FAKE);
    expect((audits[0] as { transport: string }).transport).toBe("connector_gateway");
  });
  it("audit failure does not fail an already-stored save", async () => {
    gw();
    const r = await saveOpenAiCredential(FAKE, { authorize: async () => {}, write: async () => {}, audit: async () => { throw new Error("db"); } });
    expect(r.saved).toBe(true);
  });
  it("no audit when the write fails", async () => {
    gw(); let audited = false;
    await expect(saveOpenAiCredential(FAKE, { authorize: async () => {}, write: async () => { throw new Error("x"); }, audit: async () => { audited = true; } })).rejects.toThrow();
    expect(audited).toBe(false);
  });
});
