// Atlas provenance intake — the Google Drive adapter contract.
//
// STRUCTURALLY READ ONLY. The contract exposes list/get/download and nothing
// else. There is no create, update, delete, move, rename, copy or share verb
// anywhere in this adapter, and a test asserts that the implementation surface
// contains no others.

import type { DriveFileMetadata } from "./types";

export const DRIVE_READONLY_SCOPE = "https://www.googleapis.com/auth/drive.readonly";

/** The only verbs this adapter may ever expose. */
export const DRIVE_READ_ONLY_VERBS = ["listFolder", "getFile", "downloadFile"] as const;

/** Verb stems that would indicate a mutation capability leaked in. */
export const FORBIDDEN_DRIVE_VERB_STEMS = [
  "create",
  "update",
  "patch",
  "delete",
  "remove",
  "trash",
  "move",
  "rename",
  "copy",
  "share",
  "permission",
  "upload",
  "write",
  "empty",
] as const;

export interface DriveReadOnlyAdapter {
  /** Enumerate non-trashed files directly inside a folder. */
  listFolder(folderId: string, pageSize?: number): Promise<DriveFileMetadata[]>;
  getFile(fileId: string): Promise<DriveFileMetadata>;
  /** Stream the unmodified source bytes. */
  downloadFile(fileId: string): Promise<Uint8Array>;
}
