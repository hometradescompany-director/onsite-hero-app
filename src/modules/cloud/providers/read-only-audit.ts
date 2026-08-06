// Atlas Cloud — read-only guard refusal audit.
//
// Doctrine (C17, recursive auditability): a refusal is an event. When the
// BigQuery read-only guard blocks a statement, that block must be observable
// after the fact — who asked, what was asked, which pattern condemned it, and
// under which request id, so a refusal seen in the console can be traced back
// to the exact attempt that produced it.
//
// This module is deliberately synchronous and dependency-light: `assertReadOnly`
// runs before governance, before budget resolution and before any fetch, and
// must stay that way. Audit therefore writes to an in-process ring buffer and
// to registered sinks. Durable emission (spine / ledger) is the caller's job —
// it subscribes with `onReadOnlyRefusal`.

import { redactedExcerpt } from "../redaction";

/** Which view of the statement the forbidden token was found in. */
export type RefusalMatchView = "raw" | "canonical";

export interface ReadOnlyRefusalRecord {
  /** Correlates this refusal with the attempt that caused it. */
  requestId: string;
  occurredAt: string;
  service: string;
  /** The forbidden verb that matched, upper-cased (e.g. "DELETE"). */
  matchedPattern: string;
  /** Exactly as it appeared in the matched view, before upper-casing. */
  matchedText: string;
  /** Index of the match within the matched view. */
  matchIndex: number;
  matchedIn: RefusalMatchView;
  /** Source of the guard's regex, so the audit is self-describing. */
  patternSource: string;
  /** Redacted, bounded excerpt of the offending statement. */
  sqlExcerpt: string;
  sqlLength: number;
  /** Stable non-reversible fingerprint, for grouping repeat attempts. */
  sqlFingerprint: string;
  actorUserId?: string;
  purpose?: string;
}

export type ReadOnlyRefusalSink = (record: ReadOnlyRefusalRecord) => void;

/** Caller-supplied attribution. All fields optional: the guard never blocks on it. */
export interface ReadOnlyGuardContext {
  requestId?: string;
  actorUserId?: string;
  purpose?: string;
  service?: string;
}

// ------------------------------------------------------------ ring buffer

const RING_CAPACITY = 100;
const ring: ReadOnlyRefusalRecord[] = [];
const sinks = new Set<ReadOnlyRefusalSink>();

/** Most recent refusals, newest last. Bounded — never a memory leak. */
export function recentReadOnlyRefusals(): readonly ReadOnlyRefusalRecord[] {
  return [...ring];
}

/** Test / console helper. Does not affect already-delivered sink calls. */
export function clearReadOnlyRefusalLog(): void {
  ring.length = 0;
}

/**
 * Register a durable sink (spine emitter, ledger writer, structured logger).
 * Returns an unsubscribe function. A throwing sink can never turn a refusal
 * into an allow: sink failures are swallowed.
 */
export function onReadOnlyRefusal(sink: ReadOnlyRefusalSink): () => void {
  sinks.add(sink);
  return () => sinks.delete(sink);
}

// --------------------------------------------------------------- logging

/**
 * Structured console logging is on in the running app and off under test, where
 * the fuzz suites drive thousands of refusals per run and would drown the
 * reporter. The audit record itself is always written either way.
 */
let loggingEnabled = !(globalThis as { process?: { env?: Record<string, string | undefined> } })
  .process?.env?.["VITEST"];

/** Test hook: opt back into (or out of) the structured warn line. */
export function setReadOnlyRefusalLogging(enabled: boolean): void {
  loggingEnabled = enabled;
}

// ------------------------------------------------------------ fingerprint

/** FNV-1a over the statement. Non-reversible, stable, cheap. */
function fingerprint(sql: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < sql.length; i++) {
    h ^= sql.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function newRequestId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `ro_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

// ---------------------------------------------------------------- recording

export interface RefusalFacts {
  matchedText: string;
  matchIndex: number;
  matchedIn: RefusalMatchView;
  patternSource: string;
  sql: string;
  service: string;
}

/**
 * Write one refusal to the audit log and fan it out to sinks.
 * Returns the record so the thrown CloudError can carry the same request id.
 */
export function recordReadOnlyRefusal(
  facts: RefusalFacts,
  context: ReadOnlyGuardContext = {},
): ReadOnlyRefusalRecord {
  const record: ReadOnlyRefusalRecord = {
    requestId: context.requestId ?? newRequestId(),
    occurredAt: new Date().toISOString(),
    service: context.service ?? facts.service,
    matchedPattern: facts.matchedText.toUpperCase(),
    matchedText: facts.matchedText,
    matchIndex: facts.matchIndex,
    matchedIn: facts.matchedIn,
    patternSource: facts.patternSource,
    sqlExcerpt: redactedExcerpt(facts.sql, 300),
    sqlLength: facts.sql.length,
    sqlFingerprint: fingerprint(facts.sql),
    ...(context.actorUserId !== undefined ? { actorUserId: context.actorUserId } : {}),
    ...(context.purpose !== undefined ? { purpose: context.purpose } : {}),
  };

  ring.push(record);
  if (ring.length > RING_CAPACITY) ring.splice(0, ring.length - RING_CAPACITY);

  // Structured server log — one line, already redacted, greppable by request id.
  if (loggingEnabled) console.warn(
    "[cloud.readonly.refused]",
    JSON.stringify({
      requestId: record.requestId,
      service: record.service,
      matchedPattern: record.matchedPattern,
      matchedIn: record.matchedIn,
      matchIndex: record.matchIndex,
      sqlFingerprint: record.sqlFingerprint,
      sqlLength: record.sqlLength,
      ...(record.actorUserId ? { actorUserId: record.actorUserId } : {}),
      ...(record.purpose ? { purpose: record.purpose } : {}),
    }),
  );

  for (const sink of sinks) {
    try {
      sink(record);
    } catch {
      // A broken observer must never weaken the refusal.
    }
  }

  return record;
}
