// EXAMPLE — copy this file into your module and adapt it.
//
// A worked subscriber for `device.stale` / `device.silent` that satisfies the
// full contract in SUBSCRIBING.md: cursor with overlap, consumer-side dedupe,
// bounded retry with backoff, and a failure list that stops silently instead
// of silently dropping.
//
// This file is illustrative and intentionally has no side effects on import.

import { listDeviceDecayAudit } from "../lib/audit.functions";
import {
  consumeDecayEvents,
  advanceCursor,
  DEFAULT_RETRY,
  type DeliverableEvent,
  type ConsumeReport,
} from "../lib/decay-subscription";
import type { DecayAuditEntry } from "../lib/decay-audit";

/**
 * Whatever your module already uses to remember where it got to.
 * A row in your own table is the usual choice — never a module-level variable
 * in a serverless runtime, which does not survive between invocations.
 */
export interface SubscriberCheckpoint {
  load(): Promise<{ cursor: string | null; seen: string[] }>;
  save(state: { cursor: string | null; seen: string[] }): Promise<void>;
}

/** In-memory checkpoint — fine for tests, never for production. */
export function createMemoryCheckpoint(): SubscriberCheckpoint {
  let state: { cursor: string | null; seen: string[] } = { cursor: null, seen: [] };
  return {
    load: async () => state,
    save: async (next) => { state = next; },
  };
}

/** The audit entry, narrowed to the delivery contract. */
function toDeliverable(entry: DecayAuditEntry): DeliverableEvent & { entry: DecayAuditEntry } {
  return {
    id: entry.eventId,
    name: entry.name,
    occurredAt: entry.occurredAt,
    dedupKey: entry.dedupKey,
    deviceCellId: entry.deviceCellId,
    entry,
  };
}

export interface DecaySubscriberOptions {
  checkpoint: SubscriberCheckpoint;
  /** Your effect. Must be safe to attempt more than once — see the docs. */
  onDecay: (entry: DecayAuditEntry) => Promise<void> | void;
  /** "stale" | "silent" | "all" — subscribe only to what you act on. */
  rung?: "stale" | "silent" | "all";
  limit?: number;
  /** Injected for tests. */
  fetchEvents?: typeof listDeviceDecayAudit;
}

/**
 * One poll cycle. Call it from a cron route, a React Query `refetchInterval`,
 * or after a realtime notification — the semantics hold either way, because
 * correctness comes from the dedupe + cursor, not from the trigger.
 */
export async function runDecaySubscriberOnce(
  options: DecaySubscriberOptions,
): Promise<ConsumeReport<DeliverableEvent & { entry: DecayAuditEntry }>> {
  const { checkpoint, onDecay, rung = "all", limit = 100, fetchEvents = listDeviceDecayAudit } = options;

  const { cursor, seen } = await checkpoint.load();

  const { entries } = await fetchEvents({
    data: { rung, limit, since: cursor ?? undefined },
  });

  const events = entries.map(toDeliverable);

  const report = await consumeDecayEvents({
    events,
    seen,
    policy: DEFAULT_RETRY,
    handler: (event) => onDecay(event.entry),
  });

  // Only advance past events we actually handled. A failed event keeps the
  // window open so the next cycle re-delivers it.
  const safeToAdvance = report.failed.length === 0 ? events : report.handled;
  await checkpoint.save({
    cursor: advanceCursor(cursor, safeToAdvance),
    seen: [...report.seen],
  });

  return report;
}

// ---------------------------------------------------------------------------
// A concrete effect: raise an attention flag when a device goes silent.
// Replace the body with your module's own write. Note the two properties that
// make it safe under at-least-once delivery:
//   1. it is keyed by the event's dedup key, so a repeat is a no-op upsert;
//   2. it throws on genuine failure, so the runner can retry it.
// ---------------------------------------------------------------------------

export async function exampleRaiseAttentionFlag(entry: DecayAuditEntry): Promise<void> {
  if (entry.rung !== "silent") return; // stale is informational for this subscriber

  const idempotencyKey = entry.dedupKey ?? `event:${entry.eventId}`;

  // Pseudo-write — swap for your module's upsert, keyed on idempotencyKey:
  //
  //   await supabaseAdmin.from("maintenance_flags").upsert({
  //     idempotency_key: idempotencyKey,
  //     device_id: entry.deviceCellId,
  //     reason: `Silent for ${entry.ageSeconds}s`,
  //     raised_at: entry.occurredAt,
  //   }, { onConflict: "idempotency_key" });
  //
  if (!idempotencyKey) throw new Error("invalid event: no idempotency key");
}
