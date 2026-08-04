// Device decay audit — pure shaping of the review record.
//
// A decay transition is only reviewable if we can answer three things at once:
// *when* it happened, *which device* decayed, and *who was listening* at that
// moment. This module owns the last part — matching emitted event names against
// the registry's subscription patterns — and the shaping of a display row.
// No storage, no clock, no I/O.

import type { SystemEventRow } from "@/modules/steward/types";

/** The two decay transitions the sweep announces. */
export const DECAY_EVENT_NAMES = ["device.stale", "device.silent"] as const;
export type DecayEventName = (typeof DECAY_EVENT_NAMES)[number];

export interface SubscriptionRecord {
  registry_kind: string;
  event_pattern: string;
  handler: string | null;
  is_active: boolean;
}

export interface DecaySubscriber {
  registryKind: string;
  handler: string | null;
  pattern: string;
}

export interface DecayAuditEntry {
  eventId: string;
  name: string;
  /** stale | silent — the rung the device decayed into. */
  rung: string;
  occurredAt: string;
  deviceCellId: string | null;
  deviceKey: string | null;
  deviceName: string | null;
  deviceKind: string | null;
  from: string | null;
  ageSeconds: number | null;
  overdueFactor: number | null;
  lastSeenAt: string | null;
  dedupKey: string | null;
  subscribers: DecaySubscriber[];
}

/**
 * Pure: does a subscription pattern cover this event name?
 * Patterns are either exact (`device.stale`), prefix (`device.`), or the
 * wildcard forms `*` / `device.*`.
 */
export function patternMatches(pattern: string, eventName: string): boolean {
  const p = (pattern ?? "").trim();
  if (!p) return false;
  if (p === "*") return true;
  if (p.endsWith(".*")) return eventName.startsWith(p.slice(0, -1));
  if (p.endsWith(".")) return eventName.startsWith(p);
  return p === eventName;
}

/** Pure: the active subscribers listening for a given event name. */
export function subscribersFor(
  subscriptions: SubscriptionRecord[],
  eventName: string,
): DecaySubscriber[] {
  return subscriptions
    .filter((s) => s.is_active && patternMatches(s.event_pattern, eventName))
    .map((s) => ({ registryKind: s.registry_kind, handler: s.handler, pattern: s.event_pattern }));
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

/** Pure: shape one stored event plus its context into a reviewable entry. */
export function toAuditEntry(
  event: SystemEventRow,
  subscriptions: SubscriptionRecord[],
  deviceNames: Record<string, { name: string | null; kind: string | null }> = {},
): DecayAuditEntry {
  const payload = (event.payload ?? {}) as Record<string, unknown>;
  const device = event.cell_id ? deviceNames[event.cell_id] : undefined;
  return {
    eventId: event.id,
    name: event.name,
    rung: event.name.split(".").pop() ?? event.name,
    occurredAt: event.occurred_at,
    deviceCellId: event.cell_id,
    deviceKey: str(payload['device_id']),
    deviceName: device?.name ?? null,
    deviceKind: device?.kind ?? null,
    from: str(payload['from']),
    ageSeconds: num(payload['age_seconds']),
    overdueFactor: num(payload['overdue_factor']),
    lastSeenAt: str(payload['last_seen_at']),
    dedupKey: event.dedup_key,
    subscribers: subscribersFor(subscriptions, event.name),
  };
}

/** Pure: newest-first audit log for a batch of decay events. */
export function buildDecayAudit(
  events: SystemEventRow[],
  subscriptions: SubscriptionRecord[],
  deviceNames: Record<string, { name: string | null; kind: string | null }> = {},
): DecayAuditEntry[] {
  return events
    .filter((e) => (DECAY_EVENT_NAMES as readonly string[]).includes(e.name))
    .map((e) => toAuditEntry(e, subscriptions, deviceNames))
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}
