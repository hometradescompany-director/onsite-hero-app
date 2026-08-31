// Atlas root of trust. SERVER ONLY.
//
// Hierarchy (fail closed at the bottom):
//   1. ATLAS_ROOT_SECRET explicitly supplied to the runtime.
//   2. atlas/root/v1 read from the configured cloud secret manager.
//   3. minted as 32 random bytes and stored in the secret manager, if and only
//      if a lawful root cloud identity can access Secret Manager.
//   4. typed root_not_configured.
//
// The root is never derived from project metadata, user ids, repo hashes,
// timestamps or Witness digests: those are guessable and would make every
// derived secret guessable with them.

import { cloudError } from "../cloud/errors";
import { redactedExcerpt } from "../cloud/redaction";
import { accessToken, authMethodInUse, projectId } from "../cloud/providers/google/auth.server";
import { secretFingerprint } from "../../witness/protocol/key-derivation.server";
import { utf8 } from "../../witness/protocol/hash";

export const ROOT_SECRET_NAME = "atlas-root-v1";
export const ROOT_VERSION = 1;

export type RootSource = "external_env" | "secret_manager" | "minted" | "absent";

export interface RootResolution {
  available: boolean;
  source: RootSource;
  version: number;
  fingerprint: string | null;
  /** Only populated in-process. Never serialise this. */
  bytes: Uint8Array | null;
  reason?: string;
}

const ROOT_NOT_CONFIGURED: Omit<RootResolution, "reason"> = {
  available: false,
  source: "absent",
  version: ROOT_VERSION,
  fingerprint: null,
  bytes: null,
};

export function deployment(): string {
  return process.env["ATLAS_DEPLOYMENT"] ?? (process.env["K_SERVICE"] ? "production" : "development");
}

function b64urlDecode(value: string): Uint8Array {
  const pad = value.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(pad + "=".repeat((4 - (pad.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function b64Encode(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** Root material may be supplied as base64url or as an opaque high-entropy string. */
export function rootBytesFromString(value: string): Uint8Array {
  const trimmed = value.trim();
  if (/^[A-Za-z0-9_-]{22,}$/.test(trimmed)) {
    try {
      const decoded = b64urlDecode(trimmed);
      if (decoded.length >= 16) return decoded;
    } catch {
      /* fall through to raw bytes */
    }
  }
  return utf8(trimmed);
}

/**
 * Resolve the root of trust. `allowMint` gates step 3; posture/dry-run calls
 * pass false so inspection never creates authority as a side effect.
 */
export async function resolveRoot(options: { allowMint?: boolean } = {}): Promise<RootResolution> {
  const explicit = process.env["ATLAS_ROOT_SECRET"];
  if (explicit && explicit.trim().length >= 16) {
    const bytes = rootBytesFromString(explicit);
    return {
      available: true,
      source: "external_env",
      version: ROOT_VERSION,
      fingerprint: await secretFingerprint(bytes),
      bytes,
    };
  }

  if (authMethodInUse() === "none") {
    return { ...ROOT_NOT_CONFIGURED, reason: "No ATLAS_ROOT_SECRET and no root cloud identity." };
  }

  try {
    const existing = await readSecretManager(ROOT_SECRET_NAME);
    if (existing) {
      return {
        available: true,
        source: "secret_manager",
        version: ROOT_VERSION,
        fingerprint: await secretFingerprint(existing),
        bytes: existing,
      };
    }
    if (!options.allowMint) {
      return { ...ROOT_NOT_CONFIGURED, reason: "Root absent in the secret manager; minting not requested." };
    }
    const minted = crypto.getRandomValues(new Uint8Array(32));
    await createSecretManagerSecret(ROOT_SECRET_NAME, minted);
    return {
      available: true,
      source: "minted",
      version: ROOT_VERSION,
      fingerprint: await secretFingerprint(minted),
      bytes: minted,
    };
  } catch (error) {
    const message = error instanceof Error ? redactedExcerpt(error.message) : "unknown secret manager failure";
    return { ...ROOT_NOT_CONFIGURED, reason: message };
  }
}

const SM = "https://secretmanager.googleapis.com/v1";

/** Returns null when the secret does not exist. Throws on permission failures. */
export async function readSecretManager(name: string): Promise<Uint8Array | null> {
  const token = await accessToken();
  const url = `${SM}/projects/${encodeURIComponent(projectId())}/secrets/${encodeURIComponent(name)}/versions/latest:access`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  if (res.status === 404) return null;
  if (res.status === 403) {
    throw cloudError("permission_denied", "auth", "secret_manager", { httpStatus: 403 });
  }
  if (!res.ok) {
    throw cloudError("service_unavailable", "request", "secret_manager", {
      httpStatus: res.status,
      providerMessage: redactedExcerpt(await res.text()),
    });
  }
  const json = (await res.json()) as { payload?: { data?: string } };
  const data = json.payload?.data;
  if (!data) return null;
  const bin = atob(data);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

/** Create a replication-automatic secret and add the first version. */
export async function createSecretManagerSecret(name: string, bytes: Uint8Array): Promise<void> {
  const token = await accessToken();
  const parent = `projects/${encodeURIComponent(projectId())}`;
  const create = await fetch(`${SM}/${parent}/secrets?secretId=${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ replication: { automatic: {} } }),
  });
  if (!create.ok && create.status !== 409) {
    throw cloudError("permission_denied", "request", "secret_manager", {
      httpStatus: create.status,
      providerMessage: redactedExcerpt(await create.text()),
    });
  }
  const add = await fetch(`${SM}/${parent}/secrets/${encodeURIComponent(name)}:addVersion`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ payload: { data: b64Encode(bytes) } }),
  });
  if (!add.ok) {
    throw cloudError("permission_denied", "request", "secret_manager", {
      httpStatus: add.status,
      providerMessage: redactedExcerpt(await add.text()),
    });
  }
}
