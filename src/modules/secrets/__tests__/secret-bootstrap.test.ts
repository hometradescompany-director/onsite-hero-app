import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";

import {
  ATLAS_HKDF_DOMAIN,
  derivationInfo,
  encodeBase64Url,
  hkdfSha256,
  secretFingerprint,
} from "../../../witness/protocol/key-derivation.server";
import { SECRET_DESCRIPTORS, descriptor, isDerivable } from "../registry";
import { buildSecretReceipt, containsSecretValue, verifySecretReceipt } from "../receipts";
import { resolveRoot, rootBytesFromString, deployment } from "../root.server";
import { bootstrapMissingSecrets, resolveSecret, rotateDerivedSecret, secretPosture } from "../resolver.server";
import { custodyBucketPolicy, driveServiceAccountEmail, ensureDriveReadonlyIdentity } from "../cloud-provision.server";

const ROOT = "atlas-test-root-secret-material-0123456789";

function withRoot(value: string | undefined) {
  if (value === undefined) delete process.env["ATLAS_ROOT_SECRET"];
  else process.env["ATLAS_ROOT_SECRET"] = value;
}

const savedRoot = process.env["ATLAS_ROOT_SECRET"];
const savedCron = process.env["CRON_SECRET"];

beforeEach(() => {
  withRoot(ROOT);
  delete process.env["CRON_SECRET"];
  process.env["ATLAS_DEPLOYMENT"] = "test";
});

afterEach(() => {
  withRoot(savedRoot);
  if (savedCron === undefined) delete process.env["CRON_SECRET"];
  else process.env["CRON_SECRET"] = savedCron;
  delete process.env["ATLAS_DEPLOYMENT"];
});

describe("HKDF derivation", () => {
  const bytes = rootBytesFromString(ROOT);
  const ctx = { descriptorId: "CRON_SECRET", deployment: "test", version: 1 };

  it("is deterministic for the same root, context and version", async () => {
    const a = await hkdfSha256(bytes, ctx);
    const b = await hkdfSha256(bytes, ctx);
    expect(encodeBase64Url(a)).toBe(encodeBase64Url(b));
    expect(a).toHaveLength(32);
  });

  it("changes on descriptor, deployment and version", async () => {
    const base = encodeBase64Url(await hkdfSha256(bytes, ctx));
    const other = encodeBase64Url(await hkdfSha256(bytes, { ...ctx, descriptorId: "OTHER" }));
    const prod = encodeBase64Url(await hkdfSha256(bytes, { ...ctx, deployment: "production" }));
    const v2 = encodeBase64Url(await hkdfSha256(bytes, { ...ctx, version: 2 }));
    expect(new Set([base, other, prod, v2]).size).toBe(4);
  });

  it("changes when the root changes", async () => {
    const a = encodeBase64Url(await hkdfSha256(bytes, ctx));
    const b = encodeBase64Url(await hkdfSha256(rootBytesFromString(`${ROOT}x`), ctx));
    expect(a).not.toBe(b);
  });

  it("domain-separates the info string", () => {
    expect(derivationInfo(ctx)).toContain(ATLAS_HKDF_DOMAIN);
  });

  it("refuses weak roots and absurd output lengths", async () => {
    await expect(hkdfSha256(new Uint8Array(4), ctx)).rejects.toThrow();
    await expect(hkdfSha256(bytes, ctx, 4)).rejects.toThrow();
    await expect(hkdfSha256(bytes, { ...ctx, version: 0 })).rejects.toThrow();
  });
});

describe("receipts never carry secret material", () => {
  it("omits root and derived bytes", async () => {
    const resolved = await resolveSecret("CRON_SECRET");
    expect(resolved.value).toBeTruthy();
    const serialised = JSON.stringify(resolved.receipt);
    expect(containsSecretValue(resolved.receipt, resolved.value as string)).toBe(false);
    expect(serialised).not.toContain(ROOT);
    expect(resolved.receipt.fingerprint).toMatch(/^sha256:[0-9a-f]{16}$/);
    expect(resolved.receipt.rootFingerprint).toMatch(/^sha256:[0-9a-f]{16}$/);
  });

  it("is tamper-evident", async () => {
    const { receipt } = await resolveSecret("CRON_SECRET");
    expect(await verifySecretReceipt(receipt)).toBe(true);
    expect(await verifySecretReceipt({ ...receipt, state: "ready" })).toBe(false);
  });

  it("refuses a non-fingerprint digest field", async () => {
    const d = descriptor("CRON_SECRET")!;
    await expect(
      buildSecretReceipt({
        descriptor: d,
        source: "derived_internal",
        state: "derived",
        fingerprint: "raw-secret-value",
        rootFingerprint: null,
        rootVersion: null,
        derivationVersion: 1,
        deployment: "test",
        resolvedAt: new Date().toISOString(),
      }),
    ).rejects.toThrow(/fingerprint/);
  });
});

describe("resolver policy", () => {
  it("derives internal descriptors and fingerprints change after rotation", async () => {
    const rot = await rotateDerivedSecret("CRON_SECRET", 2);
    expect(rot.previousFingerprint).not.toBe(rot.currentFingerprint);
  });

  it("never derives provider_external descriptors", async () => {
    for (const id of ["RESEND_API_KEY", "HOMEFLOW_TO_ATLAS_WEBHOOK_SECRET", "SUPABASE_SERVICE_ROLE_KEY"]) {
      const r = await resolveSecret(id);
      // Either the issuing authority already supplied it, or Atlas refuses.
      expect(r.receipt.source).not.toBe("derived_internal");
      expect(["external_env", "absent"]).toContain(r.receipt.source);
      expect(["ready", "external_required"]).toContain(r.receipt.state);
      if (r.receipt.state === "external_required") expect(r.value).toBeNull();
    }
    await expect(rotateDerivedSecret("RESEND_API_KEY", 2)).rejects.toThrow();
  });

  it("fails closed when no root is configured", async () => {
    withRoot(undefined);
    const root = await resolveRoot({ allowMint: false });
    expect(root.available).toBe(false);
    expect(root.bytes).toBeNull();
    const r = await resolveSecret("CRON_SECRET", { root });
    expect(r.value).toBeNull();
    expect(r.receipt.state).toBe("root_not_configured");
  });

  it("refuses cloud minting without a root cloud authority", async () => {
    const provision = await ensureDriveReadonlyIdentity(false);
    expect(provision.state).toBe("root_not_configured");
    expect(provision.serviceAccountEmail).toBeNull();
  });

  it("prefers an explicitly supplied operator value", async () => {
    process.env["CRON_SECRET"] = "operator-supplied-value";
    const r = await resolveSecret("CRON_SECRET");
    expect(r.receipt.source).toBe("external_env");
    expect(r.receipt.state).toBe("ready");
  });
});

describe("posture and bootstrap expose no values", () => {
  it("posture entries carry fingerprints only", async () => {
    const posture = await secretPosture();
    const text = JSON.stringify(posture);
    expect(text).not.toContain(ROOT);
    for (const e of posture.entries) {
      if (e.fingerprint) expect(e.fingerprint).toMatch(/^sha256:[0-9a-f]{16}$/);
    }
    expect(posture.deployment).toBe("test");
    expect(deployment()).toBe("test");
  });

  it("dry-run bootstrap returns receipts and typed remaining actions only", async () => {
    const result = await bootstrapMissingSecrets({ dryRun: true });
    expect(result.dryRun).toBe(true);
    expect(result.receipts.length).toBe(SECRET_DESCRIPTORS.length);
    expect(JSON.stringify(result)).not.toContain(ROOT);
    expect(result.externalRequired).toContain("RESEND_API_KEY");
    for (const r of result.receipts) {
      if (r.state === "external_required") expect(r.remainingAction).toBeTruthy();
    }
  });

  it("registry marks only internal descriptors derivable", () => {
    for (const d of SECRET_DESCRIPTORS) {
      if (isDerivable(d)) expect(d.class).toBe("derived_internal");
      if (d.rotatable) expect(d.class).toBe("derived_internal");
    }
  });
});

describe("cloud provisioning policy", () => {
  it("custody bucket is private and public-access prevented", () => {
    const p = custodyBucketPolicy("atlas-project", "australia-southeast1");
    expect(p.uniformBucketLevelAccess).toBe(true);
    expect(p.publicAccessPrevention).toBe("enforced");
    expect(p.name).toContain("atlas-provenance-custody");
  });

  it("drive identity is read-only, role-free, and discloses only an email", async () => {
    const email = driveServiceAccountEmail("atlas-project");
    expect(email).toMatch(/@atlas-project\.iam\.gserviceaccount\.com$/);
    const p = await ensureDriveReadonlyIdentity(true);
    expect(p.scope).toBe("https://www.googleapis.com/auth/drive.readonly");
    expect(p.projectRolesGranted).toHaveLength(0);
    expect(Object.keys(p)).not.toContain("key");
  });

  it("drive descriptor never becomes derivable", () => {
    const d = descriptor("GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON")!;
    expect(isDerivable(d)).toBe(false);
    expect(d.class).toBe("cloud_mintable");
  });
});

describe("repository hygiene", () => {
  const gitignore = readFileSync(".gitignore", "utf8");
  const example = readFileSync(".env.example", "utf8");

  it("ignores secret files but preserves .env.example", () => {
    for (const pattern of [".env", ".env.*", "!.env.example", "*.pem", "*.key", "credentials*.json"]) {
      expect(gitignore).toContain(pattern);
    }
  });

  it(".env.example contains names and placeholders only", () => {
    for (const line of example.split("\n")) {
      const t = line.trim();
      if (!t || t.startsWith("#") || !t.includes("=")) continue;
      const value = t.slice(t.indexOf("=") + 1).trim();
      expect(value === "" || /^[a-z0-9-]+$/.test(value)).toBe(true);
      expect(value).not.toMatch(/^eyJ|^sk_|^AIza|^sb_/);
    }
  });

  it("fingerprints are non-reversible markers", async () => {
    const fp = await secretFingerprint("a-secret-value");
    expect(fp).toMatch(/^sha256:[0-9a-f]{16}$/);
    expect(fp).not.toContain("a-secret-value");
  });
});
