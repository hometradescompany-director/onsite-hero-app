/**
 * Durable storage for the HomeFlow remote-sync runtime.
 *
 * Only two things are persisted: the offline-compatibility retry queue and the
 * sync audit trail. Both are consumer-side operational records — no Atlas
 * payloads, no claim content, no subject data, no tokens are ever written.
 */

import type { AuditEntry, QueuedRequest } from "./types";

export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SYNC_STORAGE_KEY = "homeflow.sync.persisted.v1";

export interface PersistedSyncState {
  version: 1;
  queue: QueuedRequest[];
  audit: AuditEntry[];
  savedAt: string;
}

/** localStorage when it exists, otherwise an in-memory stand-in (SSR/tests). */
export function defaultStorage(): StoragePort {
  if (typeof globalThis !== "undefined" && "localStorage" in globalThis) {
    try {
      const ls = (globalThis as { localStorage: StoragePort }).localStorage;
      ls.getItem(SYNC_STORAGE_KEY);
      return ls;
    } catch {
      /* blocked storage falls through to memory */
    }
  }
  return createMemoryStorage();
}

export function createMemoryStorage(): StoragePort {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

function isQueuedRequest(value: unknown): value is QueuedRequest {
  if (typeof value !== "object" || value === null) return false;
  const q = value as Record<string, unknown>;
  return (
    typeof q["id"] === "string" &&
    (q["operation"] === "knowledge" || q["operation"] === "event") &&
    typeof q["queuedAt"] === "string" &&
    typeof q["attempts"] === "number" &&
    typeof q["nextAttemptAt"] === "number"
  );
}

function isAuditEntry(value: unknown): value is AuditEntry {
  if (typeof value !== "object" || value === null) return false;
  const a = value as Record<string, unknown>;
  return (
    typeof a["id"] === "string" &&
    typeof a["at"] === "string" &&
    typeof a["reasonCode"] === "string" &&
    typeof a["effect"] === "string" &&
    typeof a["source"] === "string"
  );
}

/** Tolerant read: a corrupt or foreign record yields empty state, never a throw. */
export function loadPersisted(
  storage: StoragePort,
  key: string = SYNC_STORAGE_KEY,
): { queue: QueuedRequest[]; audit: AuditEntry[] } {
  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
  } catch {
    return { queue: [], audit: [] };
  }
  if (!raw) return { queue: [], audit: [] };
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedSyncState>;
    if (parsed?.version !== 1) return { queue: [], audit: [] };
    return {
      queue: Array.isArray(parsed.queue) ? parsed.queue.filter(isQueuedRequest) : [],
      audit: Array.isArray(parsed.audit) ? parsed.audit.filter(isAuditEntry) : [],
    };
  } catch {
    return { queue: [], audit: [] };
  }
}

export function savePersisted(
  storage: StoragePort,
  value: { queue: readonly QueuedRequest[]; audit: readonly AuditEntry[]; savedAt: string },
  key: string = SYNC_STORAGE_KEY,
): void {
  const record: PersistedSyncState = {
    version: 1,
    queue: [...value.queue],
    audit: [...value.audit],
    savedAt: value.savedAt,
  };
  try {
    storage.setItem(key, JSON.stringify(record));
  } catch {
    /* storage quota or private mode: persistence is best-effort */
  }
}
