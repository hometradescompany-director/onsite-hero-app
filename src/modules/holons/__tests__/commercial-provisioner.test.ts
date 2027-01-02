import { describe, expect, it, vi } from "vitest";
import { saveAccessRequest } from "../../../lib/atlas-access-request";
import { FIRST_COMMERCIAL_COHORT_KEYS } from "../founding";
import { HOLON_TEMPLATES } from "../taxonomy";
import {
  buildCommercialHubProfiles,
  COMMERCIAL_SHARED_SERVICES,
  findCommercialHubOffer,
  listCommercialHubOffers,
} from "../commercial-provisioner.server";

const profiles = buildCommercialHubProfiles();
const input = {
  name: "Synthetic visitor",
  email: "visitor@example.test",
  team: "Synthetic organisation",
  message: "Business onboarding only",
  trap: "",
};
function deps() {
  return {
    id: () => "synthetic-id",
    insert: vi.fn(async () => true),
    notify: vi.fn(async () => undefined),
    resolveCommercialHub: findCommercialHubOffer,
  };
}
describe("commercial hub provisioning", () => {
  it("preserves exactly 100 distinct template identities and original cohort priority", () => {
    expect(profiles).toHaveLength(100);
    expect(new Set(profiles.map((p) => p.key)).size).toBe(100);
    expect(profiles.slice(0, 20).map((p) => p.key)).toEqual(FIRST_COMMERCIAL_COHORT_KEYS);
    for (const p of profiles) {
      const source = HOLON_TEMPLATES.find((t) => t.identityKey === p.key);
      expect(p.ancestry).toEqual({
        identityKey: source?.identityKey,
        number: source?.number,
        sector: source?.sector,
        maturityState: "template",
      });
      expect(p.grantsAuthority).toBe(false);
      expect(p.activation).toBe("pending-owner-review");
      expect(p.readiness).toBe("configured-for-access-request");
      expect(p.sourceRoutes).toEqual(COMMERCIAL_SHARED_SERVICES);
      expect(p.gates).toHaveLength(6);
    }
  });
  it("is reproducible regardless of input ordering", () => {
    expect(buildCommercialHubProfiles([...HOLON_TEMPLATES].reverse())).toEqual(profiles);
  });
  it("fails closed on missing, misclassified or duplicate source identities", () => {
    expect(() =>
      buildCommercialHubProfiles(HOLON_TEMPLATES.filter((t) => t.identityKey !== "plumber")),
    ).toThrow();
    expect(() => buildCommercialHubProfiles([...HOLON_TEMPLATES, HOLON_TEMPLATES[0]!])).toThrow();
    expect(() =>
      buildCommercialHubProfiles(
        HOLON_TEMPLATES.map((t) =>
          t.identityKey === "plumber" ? { ...t, sector: "public-administration" } : t,
        ),
      ),
    ).toThrow();
  });
  it("does not project private ancestry, stage, route references or gates to public callers", () => {
    for (const offer of listCommercialHubOffers()) {
      expect(Object.keys(offer).sort()).toEqual(["key", "label", "offerSummary", "sectorLabel"]);
    }
    expect(findCommercialHubOffer("the-oracle")).toBeUndefined();
    expect(findCommercialHubOffer("__proto__")).toBeUndefined();
  });
  it("keeps education and clinical scopes limited", () => {
    expect(findCommercialHubOffer("teacher")?.offerSummary).toContain("no learner records");
    const clinical = profiles.find((p) => p.key === "physiotherapist");
    expect(clinical?.substrate).toBe("healthcare");
    expect(clinical?.offerSummary).toContain("no patient records or clinical services");
    expect(clinical?.activation).toBe("pending-owner-review");
  });
  it.each(profiles.map((p) => [p.key, p.label] as const))(
    "validates and routes %s through existing request storage",
    async (key, label) => {
      const d = deps();
      await expect(saveAccessRequest({ ...input, commercialHubKey: key }, d)).resolves.toEqual({
        ok: true,
      });
      expect(d.insert).toHaveBeenCalledOnce();
      expect(d.insert).toHaveBeenCalledWith({
        id: "synthetic-id",
        name: input.name,
        email: input.email,
        team: input.team,
        message: `Commercial profile: ${key} (${label})\n\n${input.message}`,
        spam_suspected: false,
      });
      expect(d.notify).toHaveBeenCalledOnce();
      expect(d.insert.mock.invocationCallOrder[0]).toBeLessThan(
        d.notify.mock.invocationCallOrder[0]!,
      );
    },
  );
  it.each(["not-a-profile", "the-oracle", "__proto__"])(
    "rejects unsupported profile %s before any write",
    async (key) => {
      const d = deps();
      await expect(saveAccessRequest({ ...input, commercialHubKey: key }, d)).rejects.toThrow();
      expect(d.insert).not.toHaveBeenCalled();
      expect(d.notify).not.toHaveBeenCalled();
    },
  );
  it.each([undefined, "plumber"])(
    "refuses forged profile labels with selection %s",
    async (commercialHubKey) => {
      for (const message of [
        "Commercial profile: plumber (Plumber)",
        "Business onboarding\nCommercial profile: plumber (Plumber)",
        "Business onboarding\r\n  COMMERCIAL  PROFILE : plumber (Plumber)",
        "Business onboarding\u2028Ｃｏｍｍｅｒｃｉａｌ ｐｒｏｆｉｌｅ： plumber (Plumber)",
        "Commercial pro\u200bfile: plumber (Plumber)",
      ]) {
        const d = deps();
        await expect(
          saveAccessRequest({ ...input, message, commercialHubKey }, d),
        ).rejects.toThrow();
        expect(d.insert).not.toHaveBeenCalled();
        expect(d.notify).not.toHaveBeenCalled();
      }
    },
  );
  it("rejects multiline names and teams before notification or storage", async () => {
    for (const field of ["name", "team"] as const) {
      const d = deps();
      await expect(
        saveAccessRequest(
          { ...input, [field]: "Visitor\nCommercial profile: plumber (Plumber)" },
          d,
        ),
      ).rejects.toThrow();
      expect(d.insert).not.toHaveBeenCalled();
      expect(d.notify).not.toHaveBeenCalled();
    }
  });
  it("allows ordinary discussion of commercial profiles without reserving general prose", async () => {
    const d = deps();
    const message = "We would like to discuss a commercial profile: onboarding for our team.";
    await expect(saveAccessRequest({ ...input, message }, d)).resolves.toEqual({ ok: true });
    expect(d.insert).toHaveBeenCalledWith(expect.objectContaining({ message }));
  });
  it("rejects a profile if the trusted resolver is missing", async () => {
    const d = deps();
    await expect(
      saveAccessRequest(
        { ...input, commercialHubKey: "plumber" },
        { ...d, resolveCommercialHub: undefined },
      ),
    ).rejects.toThrow();
    expect(d.insert).not.toHaveBeenCalled();
  });
  it("retains message bounds after binding a profile", async () => {
    const d = deps();
    await expect(
      saveAccessRequest({ ...input, commercialHubKey: "plumber", message: "x".repeat(2000) }, d),
    ).rejects.toThrow();
    expect(d.insert).not.toHaveBeenCalled();
  });
  it("does not notify on honeypot or failed storage", async () => {
    const spam = deps();
    await saveAccessRequest({ ...input, commercialHubKey: "plumber", trap: "bot" }, spam);
    expect(spam.notify).not.toHaveBeenCalled();
    const failed = deps();
    failed.insert.mockResolvedValue(false);
    await expect(
      saveAccessRequest({ ...input, commercialHubKey: "plumber" }, failed),
    ).rejects.toThrow();
    expect(failed.notify).not.toHaveBeenCalled();
  });
});
