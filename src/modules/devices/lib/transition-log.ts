// Device liveness transition log — pure selection and grouping.
//
// The decay audit answers "what was emitted?". This module answers the
// question a steward actually asks: "which devices are decaying, along which
// path, and how often?" It selects transitions by their from→to edge and
// gathers them per device. No storage, no clock, no I/O — the console renders
// whatever this returns.

import type { DecayAuditEntry } from "./decay-audit";
import type { Liveness } from "./freshness";

/** Rungs a transition can leave. */
export const TRANSITION_FROM_STATES = ["idle", "stale"] as const;
/** Rungs a transition can arrive at — the two the sweep announces. */
export const TRANSITION_TO_STATES = ["stale", "silent"] as const;

export type TransitionFrom = (typeof TRANSITION_FROM_STATES)[number];
export type TransitionTo = (typeof TRANSITION_TO_STATES)[number];

export interface TransitionFilter {
  from: TransitionFrom | "all";
  to: TransitionTo | "all";
}

export const ALL_TRANSITIONS: TransitionFilter = { from: "all", to: "all" };

/** The edge an entry represents, e.g. `idle→stale`. */
export function edgeOf(entry: DecayAuditEntry): string {
  return `${entry.from ?? "unknown"}→${entry.rung}`;
}

/** Pure: does one entry satisfy the from/to selection? */
export function matchesFilter(entry: DecayAuditEntry, filter: TransitionFilter): boolean {
  if (filter.from !== "all" && entry.from !== filter.from) return false;
  if (filter.to !== "all" && entry.rung !== filter.to) return false;
  return true;
}

/** Pure: newest-first entries matching the selection. */
export function filterTransitions(
  entries: DecayAuditEntry[],
  filter: TransitionFilter = ALL_TRANSITIONS,
): DecayAuditEntry[] {
  return entries
    .filter((e) => matchesFilter(e, filter))
    .slice()
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

export interface DeviceTransitionGroup {
  /** Registry id of the device, or null for an unattributed emission. */
  deviceCellId: string | null;
  /** Stable key used across groups, including the unattributed bucket. */
  key: string;
  deviceKey: string | null;
  deviceName: string | null;
  deviceKind: string | null;
  transitions: DecayAuditEntry[];
  /** Timestamp of the most recent transition in the group. */
  latestAt: string;
  counts: { total: number; stale: number; silent: number };
}

/**
 * Pure: gather transitions under the device they belong to, newest device
 * first. A device with no attributable id still gets a bucket — silence with
 * no owner is exactly the thing a steward must not lose sight of.
 */
export function groupTransitionsByDevice(entries: DecayAuditEntry[]): DeviceTransitionGroup[] {
  const groups = new Map<string, DeviceTransitionGroup>();

  for (const entry of entries) {
    const key = entry.deviceCellId ?? entry.deviceKey ?? "unattributed";
    let group = groups.get(key);
    if (!group) {
      group = {
        deviceCellId: entry.deviceCellId,
        key,
        deviceKey: entry.deviceKey,
        deviceName: entry.deviceName,
        deviceKind: entry.deviceKind,
        transitions: [],
        latestAt: entry.occurredAt,
        counts: { total: 0, stale: 0, silent: 0 },
      };
      groups.set(key, group);
    }
    group.transitions.push(entry);
    group.counts.total += 1;
    if (entry.rung === "stale") group.counts.stale += 1;
    if (entry.rung === "silent") group.counts.silent += 1;
    if (entry.occurredAt.localeCompare(group.latestAt) > 0) group.latestAt = entry.occurredAt;
    group.deviceName ??= entry.deviceName;
    group.deviceKind ??= entry.deviceKind;
    group.deviceKey ??= entry.deviceKey;
  }

  const out = Array.from(groups.values());
  for (const g of out) g.transitions.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  return out.sort((a, b) => b.latestAt.localeCompare(a.latestAt));
}

/** Pure: how many transitions travelled each from→to edge. */
export function summariseEdges(entries: DecayAuditEntry[]): Array<{ edge: string; count: number }> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const edge = edgeOf(entry);
    counts.set(edge, (counts.get(edge) ?? 0) + 1);
  }
  return Array.from(counts, ([edge, count]) => ({ edge, count })).sort(
    (a, b) => b.count - a.count || a.edge.localeCompare(b.edge),
  );
}

/** Pure: the rung filter the server understands, derived from the `to` filter. */
export function serverRungFor(filter: TransitionFilter): "stale" | "silent" | "all" {
  return filter.to === "all" ? "all" : filter.to;
}

/** Display label for a liveness rung. */
export const LIVENESS_LABELS: Record<Liveness | "unknown", string> = {
  live: "Live",
  idle: "Idle",
  stale: "Stale",
  silent: "Silent",
  never_seen: "Never seen",
  unknown: "Unknown",
};
