// Atlas provenance intake — pure manifest construction and summarisation.

import {
  CUSTODY_MANIFEST_KIND,
  PROVENANCE_INTAKE_ROOT_FOLDER_ID,
  type CustodyAbsence,
  type CustodyEntry,
  type CustodyEntryStatus,
  type CustodyManifest,
  type DriveFileMetadata,
} from "./types";
import { captureTimeCandidateFromFilename } from "./capture-time";

export function pendingEntry(folderId: string, file: DriveFileMetadata): CustodyEntry {
  return {
    sourceProvider: "google_drive",
    sourceFolderId: folderId,
    sourceFileId: file.id,
    originalName: file.name,
    mimeType: file.mimeType,
    sourceSizeBytes: file.sizeBytes,
    sourceCreatedTime: file.createdTime,
    sourceModifiedTime: file.modifiedTime,
    captureTimeCandidate: captureTimeCandidateFromFilename(file.name),
    sourceSha256: null,
    custodyObjectPath: null,
    custodySha256: null,
    hashMatch: false,
    copiedAt: null,
    status: "skipped",
    absence: null,
    duplicateOfSourceFileId: null,
  };
}

/** Mark same-bytes relations without collapsing two distinct source identities. */
export function annotateDuplicates(entries: CustodyEntry[]): CustodyEntry[] {
  const firstByHash = new Map<string, string>();
  return entries.map((e) => {
    if (!e.sourceSha256) return e;
    const seen = firstByHash.get(e.sourceSha256);
    if (seen === undefined) {
      firstByHash.set(e.sourceSha256, e.sourceFileId);
      return e;
    }
    return { ...e, duplicateOfSourceFileId: seen };
  });
}

export function buildManifest(input: {
  runId: string;
  folderId: string;
  intakeRootFolderId?: string;
  startedAt: string;
  completedAt: string;
  mode: CustodyManifest["mode"];
  absence: CustodyAbsence | null;
  entries: CustodyEntry[];
}): CustodyManifest {
  const entries = annotateDuplicates(input.entries);
  const counts: Record<CustodyEntryStatus, number> & { total: number } = {
    copied: 0,
    already_present: 0,
    skipped: 0,
    failed: 0,
    total: entries.length,
  };
  let totalSourceBytes = 0;
  let totalCopiedBytes = 0;
  for (const e of entries) {
    counts[e.status] += 1;
    totalSourceBytes += e.sourceSizeBytes ?? 0;
    if (e.status === "copied") totalCopiedBytes += e.sourceSizeBytes ?? 0;
  }

  return {
    kind: CUSTODY_MANIFEST_KIND,
    runId: input.runId,
    source: {
      provider: "google_drive",
      intakeRootFolderId: input.intakeRootFolderId ?? PROVENANCE_INTAKE_ROOT_FOLDER_ID,
      folderId: input.folderId,
      sourceMutated: false,
      accessMode: "read_only",
    },
    startedAt: input.startedAt,
    completedAt: input.completedAt,
    mode: input.mode,
    counts,
    totalSourceBytes,
    totalCopiedBytes,
    absence: input.absence,
    entries,
  };
}
