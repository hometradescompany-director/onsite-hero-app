// Devices — decay impact attribution.
//
// A decay transition is only *meaningful* if you can see what it cost. This
// module answers that: for each `device.stale` / `device.silent` entry, which
// system actions landed against that same device before it decayed further or
// recovered. Pure — windowing and classification only, no storage, no clock.

import type { SystemEventRow } from "@/modules/steward/types";
import { DECAY_EVENT_NAMES, type DecayAuditEntry } from "./decay-audit";

/** How an impacted action relates to the decay that preceded it. */
export type ImpactKind = "blocked" | "alert" | "recovery" | "action";

export interface DecayImpact {
  eventId: string;
  name: string;
  kind: ImpactKind;
  occurredAt: string;
  /** Seconds after the decay transition that this action landed. */
  offsetSeconds: number;
  summary: string | null;
}

export interface DecayImpactWindow {
  /** The decay event this window belongs to. */
  eventId: string;
  deviceCellId: string;
  /** Inclusive start — the moment of the transition. */
  from: string;
  /** Exclusive end — the next decay transition for the device, or open. */
  to: string | null;
}

/** Event names that close a window because the device changed liveness again. */
const CLOSING_NAMES = new Set<string>([
  ...DECAY_EVENT_NAMES,
  "device.recovered",
  "device.status_changed",
]);

const BLOCKED_MARKERS = ["blocked", "refused", "denied", "rejected", "quarantined"];
const RECOVERY_MARKERS = ["recovered", "heartbeat", "restored", "resumed"];

/** Pure: classify an impacted action by its event name. */
export function classifyImpact(eventName: string): ImpactKind {
  const n = (eventName ?? "").toLowerCase();
  if (n.startsWith("device.alert")) return "alert";
  if (BLOCKED_MARKERS.some((m) => n.includes(m))) return "blocked";
  if (RECOVERY_MARKERS.some((m) => n.includes(m))) return "recovery";
  return "action";
}

/**
 * Pure: the attribution window for each decay entry.
 *
 * A window opens at the transition and closes when the same device next
 * changes liveness — anything in between happened *while the device was in
 * that decayed state*, which is exactly what "impacted" means here.
 */
export function impactWindows(entries: DecayAuditEntry[]): DecayImpactWindow[] {
  const byDevice = new Map<string, DecayAuditEntry[]>();
  for (const e of entries) {
    if (!e.deviceCellId) continue;
    const list = byDevice.get(e.deviceCellId) ?? [];
    list.push(e);
    byDevice.set(e.deviceCellId, list);
  }

  const windows: DecayImpactWindow[] = [];
  for (const [deviceCellId, list] of byDevice) {
    const ordered = [...list].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
    ordered.forEach((entry, i) => {
      windows.push({
        eventId: entry.eventId,
        deviceCellId,
        from: entry.occurredAt,
        to: ordered[i + 1]?.occurredAt ?? null,
      });
    });
  }
  return windows;
}

function secondsBetween(from: string, to: string): number {
  const delta = (new Date(to).getTime() - new Date(from).getTime()) / 1000;
  return Number.isFinite(delta) ? Math.max(0, Math.round(delta)) : 0;
}

function summarise(payload: Record<string, unknown> | null): string | null {
  if (!payload) return null;
  for (const key of ["reason", "message", "summary", "rule", "detail", "operation"]) {
    const v = payload[key];
    if (typeof v === "string" && v.length > 0) return v;
  }
  return null;
}

/** Pure: does an event fall inside a window? */
export function withinWindow(window: DecayImpactWindow, occurredAt: string): boolean {
  if (occurredAt < window.from) return false;
  if (window.to !== null && occurredAt >= window.to) return false;
  return true;
}

/**
 * Pure: attribute candidate events to decay windows.
 *
 * Decay transitions themselves are never their own impact; liveness-closing
 * events mark the boundary rather than sit inside it.
 */
export function attributeImpacts(
  entries: DecayAuditEntry[],
  events: SystemEventRow[],
): Record<string, DecayImpact[]> {
  const windows = impactWindows(entries);
  const result: Record<string, DecayImpact[]> = {};
  for (const w of windows) result[w.eventId] = [];

  for (const event of events) {
    if (!event.cell_id) continue;
    if (CLOSING_NAMES.has(event.name)) continue;
    const window = windows.find(
      (w) => w.deviceCellId === event.cell_id && withinWindow(w, event.occurred_at),
    );
    if (!window) continue;
    result[window.eventId].push({
      eventId: event.id,
      name: event.name,
      kind: classifyImpact(event.name),
      occurredAt: event.occurred_at,
      offsetSeconds: secondsBetween(window.from, event.occurred_at),
      summary: summarise((event.payload ?? null) as Record<string, unknown> | null),
    });
  }

  for (const key of Object.keys(result)) {
    result[key].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  }
  return result;
}

/** Pure: per-kind tally for a set of impacts. */
export function summariseImpacts(impacts: DecayImpact[]): Record<ImpactKind, number> {
  const counts: Record<ImpactKind, number> = { blocked: 0, alert: 0, recovery: 0, action: 0 };
  for (const i of impacts) counts[i.kind] += 1;
  return counts;
}
