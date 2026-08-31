// Atlas Cloud — Google Cloud authentication. SERVER ONLY.
//
// Order of preference (doctrine §3):
//   1. Workload Identity / metadata server (Cloud Run) — no key material at all.
//   2. Service-account JSON key held as a server secret — development only.
// A key never reaches the browser, a log line or an event payload.

import { cloudError } from "../../errors";
import { redactedExcerpt } from "../../redaction";

const METADATA_TOKEN_URL =
  "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token";

interface CachedToken {
  token: string;
  expiresAt: number;
}

export const CLOUD_PLATFORM_SCOPE = "https://www.googleapis.com/auth/cloud-platform";

/** One cache slot per (scope, key env var) pair — scopes are never mixed. */
const cache = new Map<string, CachedToken>();

export function projectId(): string {
  const id = process.env["GOOGLE_CLOUD_PROJECT"];
  if (!id) throw cloudError("missing_credentials", "config", "google_cloud", { providerMessage: "GOOGLE_CLOUD_PROJECT is not set" });
  return id;
}

export function region(): string {
  return process.env["GOOGLE_CLOUD_REGION"] ?? "australia-southeast1";
}

export function authMethodInUse(
  keyEnvVar = "GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON",
): "workload_identity" | "service_account_key" | "none" {
  if (process.env["K_SERVICE"]) return "workload_identity";
  if (process.env[keyEnvVar]) return "service_account_key";
  return "none";
}

/** Access token for the cloud-platform scope. Cached until 60s before expiry. */
export async function accessToken(now = Date.now()): Promise<string> {
  return scopedAccessToken(CLOUD_PLATFORM_SCOPE, "GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON", now);
}

/**
 * Access token for an explicit, least-privilege scope, optionally minted from a
 * dedicated key. Never widens the default cloud-platform credential.
 */
export async function scopedAccessToken(
  scope: string,
  keyEnvVar = "GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON",
  now = Date.now(),
): Promise<string> {
  const slot = `${scope}::${keyEnvVar}`;
  const hit = cache.get(slot);
  if (hit && hit.expiresAt - 60_000 > now) return hit.token;

  const method = authMethodInUse(keyEnvVar);
  if (method === "none") {
    throw cloudError("missing_credentials", "config", "google_cloud", {
      providerMessage: `No Google credentials configured (workload identity absent, ${keyEnvVar} unset)`,
    });
  }

  const result =
    method === "workload_identity"
      ? await metadataToken(scope)
      : await serviceAccountToken(scope, keyEnvVar);
  cache.set(slot, { token: result.token, expiresAt: now + result.expiresInSeconds * 1000 });
  return result.token;
}

/** Test seam: drop every cached token. */
export function resetTokenCache(): void {
  cache.clear();
}


async function metadataToken(scope: string): Promise<{ token: string; expiresInSeconds: number }> {
  const url = `${METADATA_TOKEN_URL}?scopes=${encodeURIComponent(scope)}`;
  const res = await fetch(url, { headers: { "Metadata-Flavor": "Google" } });
  if (!res.ok) {
    throw cloudError("invalid_credentials", "auth", "google_cloud", {
      httpStatus: res.status,
      providerMessage: redactedExcerpt(await res.text()),
    });
  }
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) throw cloudError("invalid_credentials", "auth", "google_cloud");
  return { token: json.access_token, expiresInSeconds: json.expires_in ?? 3000 };
}

interface ServiceAccountKey {
  client_email?: string;
  private_key?: string;
  token_uri?: string;
  project_id?: string;
}

function parseKey(keyEnvVar: string): ServiceAccountKey {
  const raw = process.env[keyEnvVar];
  if (!raw) throw cloudError("missing_credentials", "config", "google_cloud");
  let parsed: ServiceAccountKey;
  try {
    // Accept either raw JSON or base64-encoded JSON.
    const text = raw.trim().startsWith("{") ? raw : atob(raw);
    parsed = JSON.parse(text) as ServiceAccountKey;
  } catch {
    throw cloudError("invalid_credentials", "config", "google_cloud", {
      providerMessage: `${keyEnvVar} is not valid JSON or base64 JSON`,
    });
  }
  if (!parsed.client_email || !parsed.private_key) {
    throw cloudError("invalid_credentials", "config", "google_cloud", {
      providerMessage: "Service account key is missing client_email or private_key",
    });
  }
  return parsed;
}

/** Signed-JWT grant. Uses WebCrypto so it runs in the Worker runtime. */
async function serviceAccountToken(scope: string, keyEnvVar: string): Promise<{ token: string; expiresInSeconds: number }> {
  const key = parseKey(keyEnvVar);
  const tokenUri = key.token_uri ?? "https://oauth2.googleapis.com/token";
  const iat = Math.floor(Date.now() / 1000);
  const claim = {
    iss: key.client_email,
    scope,
    aud: tokenUri,
    iat,
    exp: iat + 3600,
  };
  const header = { alg: "RS256", typ: "JWT" };
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claim))}`;
  const signature = await signRs256(unsigned, key.private_key as string);
  const assertion = `${unsigned}.${signature}`;

  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!res.ok) {
    throw cloudError("invalid_credentials", "auth", "google_cloud", {
      httpStatus: res.status,
      providerMessage: redactedExcerpt(await res.text()),
    });
  }
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) throw cloudError("invalid_credentials", "auth", "google_cloud");
  return { token: json.access_token, expiresInSeconds: json.expires_in ?? 3600 };
}

async function signRs256(input: string, pem: string): Promise<string> {
  const der = pemToArrayBuffer(pem);
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", cryptoKey, new TextEncoder().encode(input));
  return b64urlBytes(new Uint8Array(sig));
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const body = pem
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "")
    .replace(/-----END [A-Z ]*PRIVATE KEY-----/, "")
    .replace(/\s+/g, "");
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function b64url(s: string): string {
  return b64urlBytes(new TextEncoder().encode(s));
}

function b64urlBytes(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
