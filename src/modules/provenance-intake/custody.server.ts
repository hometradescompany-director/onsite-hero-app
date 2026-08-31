// Atlas provenance intake — custody run. SERVER ONLY.
//
// Reads Drive (read only), hashes the source bytes with the Witness SHA-256,
// copies the unmodified bytes into the existing private GCS `raw` zone, and
// returns a machine-readable custody manifest. No image is interpreted, no
// historical event is claimed, and the source Drive is never mutated.

import { digestBytes } from "@/witness/protocol/hash";
import { accessToken } from "../cloud/providers/google/auth.server";
import { bucketName, uploadObject } from "../cloud/providers/google/storage.server";
import { driveAuthPosture, driveReadOnly } from "./drive-readonly.server";
import { custodyFilename } from "./object-naming";
import { buildManifest, pendingEntry } from "./manifest";
import {
  RAW_PHONE_DUMP_FOLDER_ID,
  type CustodyAbsence,
  type CustodyEntry,
  type CustodyManifest,
  type DriveFileMetadata,
} from "./types";

export interface CustodyRunOptions {
  folderId?: string;
  /** dry_run lists and hashes nothing; canary copies at most `limit` files. */
  mode: CustodyManifest["mode"];
  limit?: number;
  missionId?: string;
}

/** Deterministic per-source day anchor so a rerun reuses the same object path. */
function dayAnchor(file: DriveFileMetadata): Date {
  const raw = file.createdTime ?? file.modifiedTime;
  const parsed = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(parsed) ? new Date(parsed) : new Date(0);
}

function absence(reason: CustodyAbsence["reason"], detail: string): CustodyAbsence {
  return { reason, detail };
}

function errText(e: unknown): string {
  if (typeof e === "object" && e !== null && "detail" in e) {
    const d = (e as { detail: { code?: string; providerMessage?: string } }).detail;
    return `${d.code ?? "unknown"}${d.providerMessage ? `: ${d.providerMessage}` : ""}`;
  }
  return e instanceof Error ? e.message : "unknown failure";
}

function reasonFor(e: unknown): CustodyAbsence["reason"] {
  const text = errText(e);
  if (text.startsWith("missing_credentials")) return "drive_auth_not_configured";
  if (text.startsWith("permission_denied") || text.startsWith("invalid_credentials")) {
    return "permission_denied";
  }
  if (text.startsWith("upload_rejected")) return "upload_rejected";
  return "unknown";
}

/** Existing object metadata, or null. GET only. */
async function existingObject(path: string): Promise<{ size: number | null } | null> {
  const url =
    `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucketName())}` +
    `/o/${encodeURIComponent(path)}?fields=size`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${await accessToken()}` } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`storage_metadata_${res.status}`);
  const json = (await res.json()) as { size?: string };
  const n = json.size ? Number(json.size) : NaN;
  return { size: Number.isFinite(n) ? n : null };
}

/** Re-read the stored object and hash it, so custody hash is measured not assumed. */
async function custodyHash(path: string): Promise<string> {
  const url =
    `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucketName())}` +
    `/o/${encodeURIComponent(path)}?alt=media`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${await accessToken()}` } });
  if (!res.ok) throw new Error(`storage_read_${res.status}`);
  return digestBytes(new Uint8Array(await res.arrayBuffer()));
}

export async function runCustodyIntake(options: CustodyRunOptions): Promise<CustodyManifest> {
  const folderId = options.folderId ?? RAW_PHONE_DUMP_FOLDER_ID;
  const runId = `custody-${Date.now().toString(36)}`;
  const startedAt = new Date().toISOString();
  const entries: CustodyEntry[] = [];
  let runAbsence: CustodyAbsence | null = null;

  const finish = () =>
    buildManifest({
      runId,
      folderId,
      startedAt,
      completedAt: new Date().toISOString(),
      mode: options.mode,
      absence: runAbsence,
      entries,
    });

  const posture = driveAuthPosture();
  if (!posture.configured) {
    runAbsence = absence("drive_auth_not_configured", posture.detail);
    return finish();
  }

  let files: DriveFileMetadata[];
  try {
    files = await driveReadOnly.listFolder(folderId, Math.max(1, options.limit ?? 100));
  } catch (e) {
    runAbsence = absence(reasonFor(e), errText(e));
    return finish();
  }

  const limit = options.mode === "canary" ? Math.min(options.limit ?? 1, 1) : options.limit ?? files.length;

  for (const file of files) {
    const entry = pendingEntry(folderId, file);

    if (options.mode === "dry_run") {
      entry.status = "skipped";
      entry.absence = absence("dry_run", "Metadata-only listing; no bytes were read or copied.");
      entries.push(entry);
      continue;
    }
    if (entries.filter((e) => e.status !== "skipped").length >= limit) {
      entry.status = "skipped";
      entry.absence = absence("dry_run", `Beyond this run's limit of ${limit}.`);
      entries.push(entry);
      continue;
    }
    if (file.mimeType.startsWith("application/vnd.google-apps")) {
      entry.status = "skipped";
      entry.absence = absence("unsupported_source_type", `Native Google type ${file.mimeType} has no raw bytes.`);
      entries.push(entry);
      continue;
    }

    try {
      const bytes = await driveReadOnly.downloadFile(file.id);
      entry.sourceSha256 = await digestBytes(bytes);
      entry.sourceSizeBytes = file.sizeBytes ?? bytes.byteLength;

      const intent = {
        zone: "raw" as const,
        filename: custodyFilename(file.id, file.name),
        contentType: file.mimeType,
        sizeBytes: entry.sourceSizeBytes,
        metadata: {
          ...(options.missionId ? { missionId: options.missionId } : {}),
          sha256: entry.sourceSha256,
        },
      };
      const anchor = dayAnchor(file);

      const { objectPath: plannedPath } = await import("../cloud/storage-layout").then((m) => ({
        objectPath: m.objectPath(intent, anchor),
      }));

      const already = await existingObject(plannedPath);
      if (already) {
        entry.custodyObjectPath = plannedPath;
        entry.custodySha256 = await custodyHash(plannedPath);
        entry.hashMatch = entry.custodySha256 === entry.sourceSha256;
        entry.status = entry.hashMatch ? "already_present" : "failed";
        if (!entry.hashMatch) {
          entry.absence = absence("hash_mismatch", "An object already at this path does not match the source bytes.");
        }
        entries.push(entry);
        continue;
      }

      const uploaded = await uploadObject(intent, bytes, anchor);
      entry.custodyObjectPath = uploaded.objectPath;
      entry.copiedAt = new Date().toISOString();
      entry.custodySha256 = await custodyHash(uploaded.objectPath);
      entry.hashMatch = entry.custodySha256 === entry.sourceSha256;
      entry.status = entry.hashMatch ? "copied" : "failed";
      if (!entry.hashMatch) {
        entry.absence = absence("hash_mismatch", "Stored bytes do not hash to the source digest.");
      }
    } catch (e) {
      entry.status = "failed";
      entry.absence = absence(reasonFor(e), errText(e));
    }
    entries.push(entry);
  }

  return finish();
}
