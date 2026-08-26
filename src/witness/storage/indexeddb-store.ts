/**
 * Witness Storage — browser-resident store.
 *
 * Uses IndexedDB directly (no dependencies) so an installed field app keeps a
 * complete, verifiable log with no network at all. Object stores are opened
 * with `add`, never `put`, so an existing entry or original cannot be
 * overwritten by a later write.
 */

import { WitnessError } from "../protocol/errors";
import type { DeviceIdentity, LedgerEntry } from "../protocol/types";
import type { StoredBlob, WitnessStore } from "./store";

const DB_NAME = "witness-field-log";
const DB_VERSION = 1;
const ENTRIES = "entries";
const BLOBS = "blobs";
const DEVICES = "devices";

function idb(): IDBFactory {
  const factory = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
  if (!factory) throw new WitnessError("STORE_FAILURE", "This runtime has no IndexedDB; use the in-memory store instead.");
  return factory;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = idb().open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(ENTRIES)) db.createObjectStore(ENTRIES, { keyPath: "entryId" });
      if (!db.objectStoreNames.contains(BLOBS)) db.createObjectStore(BLOBS, { keyPath: "artifactId" });
      if (!db.objectStoreNames.contains(DEVICES)) db.createObjectStore(DEVICES, { keyPath: "deviceId" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new WitnessError("STORE_FAILURE", String(request.error?.message ?? "IndexedDB open failed")));
  });
}

function run<T>(store: IDBObjectStore, request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new WitnessError("STORE_FAILURE", String(request.error?.message ?? "IndexedDB write failed")));
    void store;
  });
}

async function tx<T>(name: string, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => Promise<T>): Promise<T> {
  const db = await open();
  try {
    const transaction = db.transaction(name, mode);
    return await fn(transaction.objectStore(name));
  } finally {
    db.close();
  }
}

export class IndexedDbStore implements WitnessStore {
  readonly name = "indexeddb";

  async appendEntry(entry: LedgerEntry): Promise<void> {
    await tx(ENTRIES, "readwrite", (store) => run(store, store.add(entry)));
  }

  async listEntries(): Promise<readonly LedgerEntry[]> {
    const all = await tx(ENTRIES, "readonly", (store) => run(store, store.getAll() as IDBRequest<LedgerEntry[]>));
    return all.sort((a, b) => a.sequence - b.sequence);
  }

  async putBlob(blob: StoredBlob): Promise<void> {
    await tx(BLOBS, "readwrite", (store) => run(store, store.add(blob)));
  }

  async getBlob(artifactId: string): Promise<StoredBlob | null> {
    const found = await tx(BLOBS, "readonly", (store) => run(store, store.get(artifactId) as IDBRequest<StoredBlob | undefined>));
    return found ?? null;
  }

  async deleteBlob(artifactId: string): Promise<void> {
    await tx(BLOBS, "readwrite", (store) => run(store, store.delete(artifactId) as unknown as IDBRequest<undefined>));
  }

  async saveDevice(identity: DeviceIdentity, privateKeyJwk: JsonWebKey | null): Promise<void> {
    await tx(DEVICES, "readwrite", (store) =>
      run(store, store.put({ ...identity, privateKeyJwk }) as unknown as IDBRequest<IDBValidKey>),
    );
  }

  async loadDevices(): Promise<readonly DeviceIdentity[]> {
    const rows = await tx(DEVICES, "readonly", (store) =>
      run(store, store.getAll() as IDBRequest<(DeviceIdentity & { privateKeyJwk?: JsonWebKey })[]>),
    );
    return rows.map(({ privateKeyJwk: _private, ...identity }) => identity);
  }

  async loadPrivateKeyJwk(deviceId: string): Promise<JsonWebKey | null> {
    const row = await tx(DEVICES, "readonly", (store) =>
      run(store, store.get(deviceId) as IDBRequest<{ privateKeyJwk?: JsonWebKey } | undefined>),
    );
    return row?.privateKeyJwk ?? null;
  }
}
