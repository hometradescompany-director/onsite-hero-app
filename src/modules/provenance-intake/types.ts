// Atlas provenance intake — custody types (pure, no I/O).
//
// PART ONE SCOPE: custody only. Bytes are moved, hashed and described.
// Nothing here interprets image content, reconstructs a historical event, or
// makes an `observed` claim about the past. Source metadata, candidate capture
// time and custody copy time are three different facts and stay separate.

export const CUSTODY_MANIFEST_KIND = "AtlasProvenanceCustodyManifest/v1" as const;

/** Epistemic standing available to Part One. `observed` is deliberately absent. */
export type CustodyStanding = "derived" | "asserted" | "unknown";

export type CaptureTimeBasis = "filename";

export interface CaptureTimeCandidate {
  /** ISO-8601 with no timezone claim beyond what the basis establishes. */
  value: string;
  basis: CaptureTimeBasis;
  standing: CustodyStanding;
}

export type CustodyEntryStatus = "copied" | "already_present" | "skipped" | "failed";

export type CustodyAbsenceReason =
  | "drive_auth_not_configured"
  | "custody_storage_not_configured"
  | "permission_denied"
  | "source_unreadable"
  | "hash_mismatch"
  | "upload_rejected"
  | "dry_run"
  | "unsupported_source_type"
  | "unknown";

export interface CustodyAbsence {
  reason: CustodyAbsenceReason;
  detail: string;
}

/** Read-only projection of a Drive file. Metadata only, never a capture claim. */
export interface DriveFileMetadata {
  id: string;
  name: string;
  mimeType: string;
  /** Drive reports size as a string; null when Drive does not know it. */
  sizeBytes: number | null;
  createdTime: string | null;
  modifiedTime: string | null;
  md5Checksum: string | null;
}

export interface CustodyEntry {
  sourceProvider: "google_drive";
  sourceFolderId: string;
  sourceFileId: string;
  originalName: string;
  mimeType: string;
  sourceSizeBytes: number | null;
  /** Drive metadata. Explicitly NOT capture time. */
  sourceCreatedTime: string | null;
  sourceModifiedTime: string | null;
  captureTimeCandidate: CaptureTimeCandidate | null;
  sourceSha256: string | null;
  custodyObjectPath: string | null;
  custodySha256: string | null;
  hashMatch: boolean;
  copiedAt: string | null;
  status: CustodyEntryStatus;
  absence: CustodyAbsence | null;
  /** Another source file id in this run with an identical sourceSha256. */
  duplicateOfSourceFileId: string | null;
}

export interface CustodyManifest {
  kind: typeof CUSTODY_MANIFEST_KIND;
  runId: string;
  source: {
    provider: "google_drive";
    intakeRootFolderId: string;
    folderId: string;
    /** Structural invariant, asserted by the adapter contract and its tests. */
    sourceMutated: false;
    accessMode: "read_only";
  };
  startedAt: string;
  completedAt: string;
  mode: "dry_run" | "canary" | "full";
  counts: Record<CustodyEntryStatus, number> & { total: number };
  totalSourceBytes: number;
  totalCopiedBytes: number;
  /** Run-level blocker when nothing could be attempted. */
  absence: CustodyAbsence | null;
  entries: CustodyEntry[];
}

/** The declared intake topology. Downstream folders are never written here. */
export const PROVENANCE_INTAKE_ROOT_FOLDER_ID = "1EQ2WyIulgd4T4AHusGn5yrp42prO45hN";
export const RAW_PHONE_DUMP_FOLDER_ID = "1BEbMfqPQcGUWrx7Gb1XjmyWYJ5dNMH_E";
