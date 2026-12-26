import { describe, expect, it } from "vitest";
import {
  CREDENTIAL_PROVIDER_IDS,
  CREDENTIAL_PURPOSE_IDS,
  DEFAULT_EXPIRY_DAYS,
  credentialProvider,
  expiryFromDays,
  secretRefFor,
  validateCredentialValue,
} from "../catalog";
import { classifySecretManagerWriteError } from "../secret-manager-errors";
import { saveProviderCredential, type SaveProviderCredentialDeps } from "../service.server";
import { resolveProviderCredential, type ActiveBinding } from "../resolver.server";
import { secretFingerprint } from "../../key-derivation.server";

const ORG = "11111111-2222-4333-8444-555555555555";
const OTHER_ORG = "99999999-2222-4333-8444-555555555555";
const OPENAI = "sk-test-" + "x".repeat(40);
const GEMINI = "AIza" + "B".repeat(35);
const NOW = new Date("2026-11-15T00:00:00.000Z");

function deps(over: Partial<SaveProviderCredentialDeps> = {}) {
  const calls = { writes: [] as { name: string; value: string }[], registers: [] as unknown[], authorized: 0 };
  const d: SaveProviderCredentialDeps = {
    authorize: async () => { calls.authorized += 1; },
    activeOrganisationId: async () => ORG,
    transport: () => "connector_gateway",
    projectId: () => "test-project",
    write: async (name, bytes) => { calls.writes.push({ name, value: new TextDecoder().decode(bytes) }); },
    register: async (r) => { calls.registers.push(r); return { id: "b-1" }; },
    now: () => NOW,
    ...over,
  };
  return { d, calls };
}

describe("catalog", () => {
  it("declares exactly OpenAI and Gemini, matching the database CHECK", () => {
    expect([...CREDENTIAL_PROVIDER_IDS]).toEqual(["openai", "gemini"]);
    expect([...CREDENTIAL_PURPOSE_IDS]).toEqual(["companion_chat", "model_inference"]);
  });
  it("suggests a 90-day expiry and bounds it to 1..365 days", () => {
    expect(DEFAULT_EXPIRY_DAYS).toBe(90);
    expect(expiryFromDays(undefined, NOW).toISOString()).toBe("2027-02-13T00:00:00.000Z");
    expect(() => expiryFromDays(0, NOW)).toThrow();
    expect(() => expiryFromDays(366, NOW)).toThrow();
    expect(() => expiryFromDays(1.5, NOW)).toThrow();
    expect(expiryFromDays(365, NOW).getTime() - NOW.getTime()).toBe(365 * 86_400_000);
  });
  it("derives the secret name from provider, purpose and tenant only", () => {
    expect(secretRefFor("openai", "companion_chat", ORG)).toBe(`atlas-cred-openai-companion-chat-${ORG}`);
    expect(() => secretRefFor("openai", "companion_chat", "../root")).toThrow();
    expect(() => secretRefFor("anthropic" as never, "companion_chat", ORG)).toThrow();
  });
  it("validates per provider and never echoes the value", () => {
    expect(validateCredentialValue("openai", OPENAI)).toBe(OPENAI);
    expect(validateCredentialValue("gemini", GEMINI)).toBe(GEMINI);
    for (const [p, v] of [["openai", GEMINI], ["gemini", OPENAI]] as const) {
      try { validateCredentialValue(p, v); throw new Error("accepted"); }
      catch (e) { expect((e as Error).message).not.toContain(v); expect((e as Error).message).not.toBe("accepted"); }
    }
  });
  it("only owners and admins may hold credential stewardship per provider", () => {
    for (const id of CREDENTIAL_PROVIDER_IDS) expect(credentialProvider(id)?.allowedRoles).toEqual(["owner", "admin"]);
  });
});

describe("secret manager write errors", () => {
  it("separates a disabled API from missing permission", () => {
    const err = (status: number, msg = "") => Object.assign(new Error("x"), { detail: { httpStatus: status, providerMessage: msg } });
    expect(classifySecretManagerWriteError(err(403, "SERVICE_DISABLED: Secret Manager API has not been used"))).toBe("service_disabled");
    expect(classifySecretManagerWriteError(err(403, "PERMISSION_DENIED"))).toBe("permission_denied");
    expect(classifySecretManagerWriteError(err(500))).toBe("refused");
  });
});

describe("saveProviderCredential", () => {
  it("authorizes before anything else and refuses without writing", async () => {
    const { d, calls } = deps({ authorize: async () => { throw new Error("Forbidden"); } });
    await expect(saveProviderCredential({ provider: "openai", purpose: "companion_chat", value: OPENAI }, d)).rejects.toThrow(/Forbidden/);
    expect(calls.writes).toHaveLength(0); expect(calls.registers).toHaveLength(0);
  });
  it("refuses unknown providers, purposes and types", async () => {
    const { d, calls } = deps();
    await expect(saveProviderCredential({ provider: "anthropic", purpose: "companion_chat", value: OPENAI }, d)).rejects.toThrow(/Unknown provider/);
    await expect(saveProviderCredential({ provider: "openai", purpose: "root", value: OPENAI }, d)).rejects.toThrow(/purpose/);
    await expect(saveProviderCredential({ provider: "openai", purpose: "companion_chat", credentialType: "oauth", value: OPENAI }, d)).rejects.toThrow(/type/);
    expect(calls.writes).toHaveLength(0);
  });
  it("fails closed without an active organisation", async () => {
    const { d, calls } = deps({ activeOrganisationId: async () => null });
    await expect(saveProviderCredential({ provider: "gemini", purpose: "companion_chat", value: GEMINI }, d)).rejects.toThrow(/organisation/);
    expect(calls.writes).toHaveLength(0);
  });
  it("fails closed without a cloud identity", async () => {
    const { d, calls } = deps({ transport: () => "none" });
    await expect(saveProviderCredential({ provider: "openai", purpose: "companion_chat", value: OPENAI }, d)).rejects.toThrow(/Google Cloud connector/);
    expect(calls.writes).toHaveLength(0);
  });
  it("writes the value only to the tenant-derived secret and registers its fingerprint", async () => {
    const { d, calls } = deps();
    const out = await saveProviderCredential({ provider: "gemini", purpose: "companion_chat", value: GEMINI, expiresInDays: 30 }, d);
    expect(calls.writes).toEqual([{ name: `atlas-cred-gemini-companion-chat-${ORG}`, value: GEMINI }]);
    expect(calls.registers).toEqual([{ provider: "gemini", purpose: "companion_chat", credentialType: "api_key", fingerprint: await secretFingerprint(GEMINI), expiresAt: "2026-12-15T00:00:00.000Z" }]);
    expect(JSON.stringify(calls.registers)).not.toContain(GEMINI);
    expect(JSON.stringify(out)).not.toContain(GEMINI);
    expect(out).toMatchObject({ saved: true, bindingId: "b-1", secretRef: `atlas-cred-gemini-companion-chat-${ORG}` });
  });
  it("surfaces the exact non-secret IAM blocker without the value", async () => {
    const { d } = deps({ write: async () => { throw Object.assign(new Error(OPENAI), { detail: { httpStatus: 403, providerMessage: "SERVICE_DISABLED" } }); } });
    const p = saveProviderCredential({ provider: "openai", purpose: "companion_chat", value: OPENAI }, d);
    await expect(p).rejects.toThrow(/secretmanager\.googleapis\.com/);
    await p.catch((e: Error) => {
      expect(e.message).not.toContain(OPENAI);
      // The cloud project and the secret's location stay in the server log.
      expect(e.message).not.toContain("test-project");
      expect(e.message).not.toContain("atlas-cred-");
    });
    const { d: d2, calls } = deps({ write: async () => { throw Object.assign(new Error("x"), { detail: { httpStatus: 403 } }); } });
    await expect(saveProviderCredential({ provider: "openai", purpose: "companion_chat", value: OPENAI }, d2))
      .rejects.toThrow(/secretmanager\.secrets\.create.*secretmanager\.versions\.add.*secretmanager\.versions\.access/);
    expect(calls.registers).toHaveLength(0);
  });
  it("a registry failure after the write is reported, never a silent success", async () => {
    const { d } = deps({ register: async () => { throw new Error(`db ${OPENAI}`); } });
    const p = saveProviderCredential({ provider: "openai", purpose: "companion_chat", value: OPENAI }, d);
    await expect(p).rejects.toThrow(/not registered/);
    await p.catch((e: Error) => expect(e.message).not.toContain(OPENAI));
  });
});

describe("resolveProviderCredential", () => {
  const binding = async (over: Partial<ActiveBinding> = {}): Promise<ActiveBinding> => ({
    id: "b-1", organisationId: ORG, provider: "openai", purpose: "companion_chat",
    secretRef: `atlas-cred-openai-companion-chat-${ORG}`, fingerprint: await secretFingerprint(OPENAI),
    expiresAt: "2027-01-01T00:00:00.000Z", status: "active", ...over,
  });
  const base = async (over: Record<string, unknown> = {}) => ({
    loadActiveBinding: async () => binding(),
    transport: () => "connector_gateway" as const,
    read: async () => new TextEncoder().encode(OPENAI),
    now: () => NOW,
    ...over,
  });
  const q = { organisationId: ORG, provider: "openai" as const, purpose: "companion_chat" as const };

  it("ready only when registered, unexpired and fingerprint matches", async () => {
    const r = await resolveProviderCredential(q, await base());
    expect(r.state).toBe("ready"); expect(r.value).toBe(OPENAI);
  });
  it("fails closed for every non-ready case", async () => {
    const cases: [string, Record<string, unknown>, Partial<typeof q>?][] = [
      ["no_tenant", {}, { organisationId: null as never }],
      ["not_registered", { loadActiveBinding: async () => null }],
      ["expired", { loadActiveBinding: async () => binding({ expiresAt: "2026-11-14T00:00:00.000Z" }) }],
      ["revoked", { loadActiveBinding: async () => binding({ status: "revoked" }) }],
      ["reference_mismatch", { loadActiveBinding: async () => binding({ secretRef: `atlas-cred-openai-companion-chat-${OTHER_ORG}` }) }],
      ["cloud_identity_missing", { transport: () => "none" }],
      ["secret_missing", { read: async () => null }],
      ["permission_denied", { read: async () => { throw Object.assign(new Error("x"), { detail: { code: "permission_denied" } }); } }],
      ["unavailable", { read: async () => { throw new Error("network"); } }],
      ["fingerprint_mismatch", { read: async () => new TextEncoder().encode("sk-other-" + "y".repeat(40)) }],
    ];
    for (const [state, over, qOver] of cases) {
      const r = await resolveProviderCredential({ ...q, ...qOver }, await base(over));
      expect(r.state, state).toBe(state);
      expect(r.value, state).toBeNull();
    }
  });
  it("reads only the binding's own derived name", async () => {
    let asked = "";
    await resolveProviderCredential(q, await base({ read: async (n: string) => { asked = n; return new TextEncoder().encode(OPENAI); } }));
    expect(asked).toBe(`atlas-cred-openai-companion-chat-${ORG}`);
  });
});
