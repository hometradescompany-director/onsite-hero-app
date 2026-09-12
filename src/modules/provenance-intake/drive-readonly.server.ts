// Atlas provenance intake — Google Drive read-only adapter. SERVER ONLY.
//
// Uses a least-privilege drive.readonly token minted from a dedicated key when
// one is configured (GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON), otherwise from the
// existing cloud identity only when explicitly authorised. The generic
// cloud-platform token is never widened.

import { cloudError, classifyGoogleFailure } from "../cloud/errors";
import { redactedExcerpt } from "../cloud/redaction";
import { scopedAccessToken } from "../cloud/providers/google/auth.server";
import { gatewayAvailable, gatewayFetch } from "../cloud/providers/google/gateway.server";
import { DRIVE_READONLY_SCOPE, type DriveReadOnlyAdapter } from "./drive-readonly.contract";
import type { DriveFileMetadata } from "./types";

const SERVICE = "google_drive";
const API = "https://www.googleapis.com/drive/v3";
const DEDICATED_KEY_ENV = "GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON";
const FIELDS = "id,name,mimeType,size,createdTime,modifiedTime,md5Checksum";

export interface DriveAuthPosture {
  configured: boolean;
  keySource: "dedicated" | "shared_cloud_identity" | "connector_gateway" | "none";
  /** Non-secret identity only. Key material is never read out of this module. */
  serviceIdentityEmail: string | null;
  detail: string;
}

function keyEnvVar(): string | null {
  if (process.env[DEDICATED_KEY_ENV]) return DEDICATED_KEY_ENV;
  if (
    process.env["GOOGLE_DRIVE_USE_CLOUD_IDENTITY"] === "true" &&
    process.env["GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON"]
  ) {
    return "GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON";
  }
  return null;
}

/** Discloses presence and the client_email only — never key contents. */
export function driveAuthPosture(): DriveAuthPosture {
  const env = keyEnvVar();
  if (!env && gatewayAvailable("google_drive")) {
    return {
      configured: true,
      keySource: "connector_gateway",
      serviceIdentityEmail: null,
      detail:
        "Reached through the linked Lovable Google Drive connector. Read-only; no service-account key is held by Atlas.",
    };
  }
  if (!env) {
    return {
      configured: false,
      keySource: "none",
      serviceIdentityEmail: null,
      detail:
        `Set ${DEDICATED_KEY_ENV} with a drive.readonly-capable service account, or set ` +
        "GOOGLE_DRIVE_USE_CLOUD_IDENTITY=true to explicitly authorise reuse of the cloud identity.",
    };
  }
  let email: string | null = null;
  try {
    const raw = process.env[env] as string;
    const text = raw.trim().startsWith("{") ? raw : atob(raw);
    const parsed = JSON.parse(text) as { client_email?: string };
    email = parsed.client_email ?? null;
  } catch {
    email = null;
  }
  return {
    configured: true,
    keySource: env === DEDICATED_KEY_ENV ? "dedicated" : "shared_cloud_identity",
    serviceIdentityEmail: email,
    detail: email
      ? "Share the source folder read-only with this identity."
      : "Key present but client_email could not be read.",
  };
}

async function token(): Promise<string> {
  const env = keyEnvVar();
  if (!env) {
    throw cloudError("missing_credentials", "config", SERVICE, {
      providerMessage: driveAuthPosture().detail,
    });
  }
  return scopedAccessToken(DRIVE_READONLY_SCOPE, env);
}

async function get(path: string, query: Record<string, string>): Promise<Response> {
  const qs = new URLSearchParams(query).toString();
  // GET only. This adapter issues no other HTTP method, ever.
  if (!keyEnvVar() && gatewayAvailable("google_drive")) {
    return gatewayFetch("google_drive", `/drive/v3${path}?${qs}`, { method: "GET" });
  }
  return fetch(`${API}${path}?${qs}`, {
    method: "GET",
    headers: { authorization: `Bearer ${await token()}` },
  });
}

function fail(res: Response, text: string): never {
  throw cloudError(classifyGoogleFailure(res.status, text), "response", SERVICE, {
    httpStatus: res.status,
    providerMessage: redactedExcerpt(text),
  });
}

function toMetadata(raw: Record<string, unknown>): DriveFileMetadata {
  const size = raw["size"];
  const parsed = typeof size === "string" ? Number(size) : typeof size === "number" ? size : NaN;
  return {
    id: String(raw["id"] ?? ""),
    name: String(raw["name"] ?? ""),
    mimeType: String(raw["mimeType"] ?? "application/octet-stream"),
    sizeBytes: Number.isFinite(parsed) ? parsed : null,
    createdTime: typeof raw["createdTime"] === "string" ? raw["createdTime"] : null,
    modifiedTime: typeof raw["modifiedTime"] === "string" ? raw["modifiedTime"] : null,
    md5Checksum: typeof raw["md5Checksum"] === "string" ? raw["md5Checksum"] : null,
  };
}

/**
 * Cheapest safe proof of authentication: one bounded GET of the caller's own
 * Drive identity. No folder scan, no file content, no write verb.
 */
export async function driveHealthCheck(): Promise<{ ok: boolean; latencyMs: number; detail: string }> {
  const started = Date.now();
  if (!keyEnvVar() && !gatewayAvailable("google_drive")) {
    return { ok: false, latencyMs: 0, detail: "missing_credentials" };
  }
  try {
    const res = await get("/about", { fields: "user(displayName)" });
    if (!res.ok) fail(res, await res.text());
    return { ok: true, latencyMs: Date.now() - started, detail: "drive.readonly authentication ok" };
  } catch (e) {
    const detail =
      typeof e === "object" && e !== null && "detail" in e
        ? String((e as { detail: { code: string } }).detail.code)
        : redactedExcerpt(String(e), 120);
    return { ok: false, latencyMs: Date.now() - started, detail };
  }
}

export const driveReadOnly: DriveReadOnlyAdapter = {
  async listFolder(folderId: string, pageSize = 100): Promise<DriveFileMetadata[]> {
    const res = await get("/files", {
      q: `'${folderId}' in parents and trashed = false`,
      fields: `files(${FIELDS})`,
      pageSize: String(Math.max(1, Math.min(1000, pageSize))),
      orderBy: "name",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (!res.ok) fail(res, await res.text());
    const json = (await res.json()) as { files?: Record<string, unknown>[] };
    return (json.files ?? []).map(toMetadata);
  },

  async getFile(fileId: string): Promise<DriveFileMetadata> {
    const res = await get(`/files/${encodeURIComponent(fileId)}`, {
      fields: FIELDS,
      supportsAllDrives: "true",
    });
    if (!res.ok) fail(res, await res.text());
    return toMetadata((await res.json()) as Record<string, unknown>);
  },

  async downloadFile(fileId: string): Promise<Uint8Array> {
    const res = await get(`/files/${encodeURIComponent(fileId)}`, {
      alt: "media",
      supportsAllDrives: "true",
    });
    if (!res.ok) fail(res, await res.text());
    return new Uint8Array(await res.arrayBuffer());
  },
};
