/**
 * Witness Storage — the persistence contract.
 *
 * Offline-first: every write lands locally first and is complete on its own.
 * Implementations may be in-memory, browser-resident, or native; none of them
 * may offer an "update entry" or "replace original" operation.
 */

import type { DeviceIdentity, LedgerEntry } from "../protocol/types";

export interface StoredBlob {
  readonly artifactId: string;
  readonly mimeType: string;
  readonly bytes: Uint8Array;
}

export interface WitnessStore {
  readonly name: string;
  /** Append-only. Implementations must refuse to overwrite an existing entry. */
  appendEntry(entry: LedgerEntry): Promise<void>;
  listEntries(): Promise<readonly LedgerEntry[]>;
  putBlob(blob: StoredBlob): Promise<void>;
  getBlob(artifactId: string): Promise<StoredBlob | null>;
  /** Removing bytes never removes the record of them; callers declare a typed absence. */
  deleteBlob(artifactId: string): Promise<void>;
  saveDevice(identity: DeviceIdentity, privateKeyJwk: JsonWebKey | null): Promise<void>;
  loadDevices(): Promise<readonly DeviceIdentity[]>;
  loadPrivateKeyJwk(deviceId: string): Promise<JsonWebKey | null>;
}
