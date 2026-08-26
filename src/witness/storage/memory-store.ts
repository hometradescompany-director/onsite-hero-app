/** Witness Storage — in-memory reference implementation. Used by tests and previews. */

import { WitnessError } from "../protocol/errors";
import type { DeviceIdentity, LedgerEntry } from "../protocol/types";
import type { StoredBlob, WitnessStore } from "./store";

export class MemoryStore implements WitnessStore {
  readonly name = "memory";
  private entries: LedgerEntry[] = [];
  private blobs = new Map<string, StoredBlob>();
  private devices = new Map<string, DeviceIdentity>();
  private keys = new Map<string, JsonWebKey>();

  async appendEntry(entry: LedgerEntry): Promise<void> {
    if (this.entries.some((e) => e.entryId === entry.entryId))
      throw new WitnessError("STORE_FAILURE", `Entry ${entry.entryId} already exists; the log is append-only.`);
    this.entries.push(entry);
  }

  async listEntries(): Promise<readonly LedgerEntry[]> {
    return [...this.entries].sort((a, b) => a.sequence - b.sequence);
  }

  async putBlob(blob: StoredBlob): Promise<void> {
    if (this.blobs.has(blob.artifactId))
      throw new WitnessError("ORIGINAL_IMMUTABLE", `Bytes for ${blob.artifactId} are already stored and cannot be replaced.`);
    this.blobs.set(blob.artifactId, blob);
  }

  async getBlob(artifactId: string): Promise<StoredBlob | null> {
    return this.blobs.get(artifactId) ?? null;
  }

  async deleteBlob(artifactId: string): Promise<void> {
    this.blobs.delete(artifactId);
  }

  async saveDevice(identity: DeviceIdentity, privateKeyJwk: JsonWebKey | null): Promise<void> {
    this.devices.set(identity.deviceId, identity);
    if (privateKeyJwk) this.keys.set(identity.deviceId, privateKeyJwk);
  }

  async loadDevices(): Promise<readonly DeviceIdentity[]> {
    return [...this.devices.values()];
  }

  async loadPrivateKeyJwk(deviceId: string): Promise<JsonWebKey | null> {
    return this.keys.get(deviceId) ?? null;
  }
}
