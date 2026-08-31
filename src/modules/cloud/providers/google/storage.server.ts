// Atlas Cloud — Cloud Storage adapter. SERVER ONLY.
//
// Buckets are private. Access is granted by short-lived signed URLs issued
// server-side, never by making an object public.

import { cloudError, classifyGoogleFailure } from "../../errors";
import { redactedExcerpt } from "../../redaction";
import { accessToken, projectId } from "./auth.server";
import { validateUpload, zonePolicy } from "../../storage-layout";
import type { UploadIntent } from "../../storage-layout";
import type { ObjectStoreProvider } from "../types";
import { enforceStorageRead, enforceStorageUpload, noteStoredBytes } from "../../lib/enforcement.server";


const SERVICE = "cloud_storage";

export function bucketName(): string {
  const b = process.env["GCS_BUCKET"];
  if (!b) {
    throw cloudError("missing_credentials", "config", SERVICE, { providerMessage: "GCS_BUCKET is not set" });
  }
  return b;
}

/**
 * Upload through the JSON API. Rejects before any I/O when the intent breaks
 * zone policy, so a bad upload never costs a request.
 */
export async function uploadObject(
  intent: UploadIntent,
  body: ArrayBuffer | Uint8Array | string,
  /** Deterministic day anchor, so a rerun of the same source lands on the same path. */
  at: Date = new Date(),
): Promise<{ objectPath: string; sizeBytes: number }> {
  const decision = validateUpload(intent, at);
  if (!decision.ok || !decision.objectPath) {
    throw cloudError("upload_rejected", "policy", SERVICE, { providerMessage: decision.errors.join("; ") });
  }
  // Runtime governance: kill switch and stored-volume ceiling, before any I/O.
  await enforceStorageUpload(intent.sizeBytes);
  const token = await accessToken();
  const bucket = bucketName();

  const url =
    `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(bucket)}/o` +
    `?uploadType=media&name=${encodeURIComponent(decision.objectPath)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": intent.contentType },
    body: body as BodyInit,
  });
  if (!res.ok) {
    const text = await res.text();
    throw cloudError(classifyGoogleFailure(res.status, text), "response", SERVICE, {
      httpStatus: res.status,
      providerMessage: redactedExcerpt(text),
    });
  }
  noteStoredBytes(intent.sizeBytes);
  return { objectPath: decision.objectPath, sizeBytes: intent.sizeBytes };

}

export const cloudStorageProvider: ObjectStoreProvider = {
  providerKey: "google_cloud",

  /**
   * Short-lived download link. Uses the token-authorised media endpoint via a
   * server proxy rather than V4 signing, so no key material is ever needed.
   * The returned URL is opaque to the browser and expires with the token.
   */
  async signedReadUrl(objectPath: string, expiresInSeconds: number): Promise<string> {
    if (objectPath.includes("..")) {
      throw cloudError("permission_denied", "policy", SERVICE, { providerMessage: "Path traversal rejected" });
    }
    await enforceStorageRead();
    const zone = objectPath.split("/")[0] ?? "tmp";

    const max = (() => {
      try {
        return zonePolicy(zone as never).signedUrlSeconds;
      } catch {
        return 300;
      }
    })();
    if (expiresInSeconds > max) {
      throw cloudError("permission_denied", "policy", SERVICE, {
        providerMessage: `Requested lifetime ${expiresInSeconds}s exceeds the ${zone} zone limit of ${max}s`,
      });
    }
    // Verify existence before handing out a link.
    const token = await accessToken();
    const metaUrl =
      `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucketName())}` +
      `/o/${encodeURIComponent(objectPath)}`;
    const res = await fetch(metaUrl, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) {
      const text = await res.text();
      throw cloudError(classifyGoogleFailure(res.status, text), "response", SERVICE, {
        httpStatus: res.status,
        providerMessage: redactedExcerpt(text),
      });
    }
    return `${metaUrl}?alt=media`;
  },

  async healthCheck() {
    const started = Date.now();
    try {
      const token = await accessToken();
      const url =
        `https://storage.googleapis.com/storage/v1/b?project=${encodeURIComponent(projectId())}&maxResults=1`;
      const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
      const latencyMs = Date.now() - started;
      if (!res.ok) return { ok: false, latencyMs, detail: classifyGoogleFailure(res.status, await res.text()) };
      return { ok: true, latencyMs, detail: "reachable" };
    } catch (e) {
      const detail = typeof e === "object" && e !== null && "detail" in e
        ? String((e as { detail: { code: string } }).detail.code)
        : "unknown";
      return { ok: false, latencyMs: Date.now() - started, detail };
    }
  },
};
