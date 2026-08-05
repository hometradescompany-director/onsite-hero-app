// Denial alert subscriptions — pure policy over refused access attempts.
//
// The audit drawer already answers "who was refused?" after the fact. A
// subscription is a different declaration: a human said, in advance, that
// refusals against *this* body are worth interrupting someone for.
//
// This module owns only the decision. It stores nothing, reads no clock of
// its own, and sends nothing — it plans alerts, and the caller emits them on
// the event spine where subscribers already know how to dedupe and retry.
//
// Idempotency: one alert per subscription per window bucket. The dedup key
// pins the newest refusal in the burst, so a quiet window ends the spell and
// a later burst is allowed to raise again — exactly once.

import type { AuditDenialEntry } from "@/lib/cosmos-audit.server";
import type { CosmosAuditScope } from "./audit";

export type DenialSource = "gateway" | "permission";

export interface DenialAlertSubscription {
  id: string;
  name: string;
  enabled: boolean;
  /** The Cosmos body being watched. */
  nodeId: string;
  nodeLabel: string;
  scope: CosmosAuditScope;
  /** null = refusals from any substrate. */
  source: DenialSource | null;
  /** null = refusals at any stage. */
  stage: string | null;
  /** How many refusals inside the window before the alert is worth raising. */
  thresholdCount: number;
  windowMinutes: number;
  subscriberUserIds: string[];
  lastRaisedAt: string | null;
  lastDedupKey: string | null;
}

/** Row shape stored in `denial_alert_subscriptions`. */
export interface DenialAlertSubscriptionRow {
  id: string;
  name: string;
  enabled: boolean;
  node_id: string;
  node_label: string | null;
  subjects: string[] | null;
  prefixes: string[] | null;
  domains: string[] | null;
  source: string | null;
  stage: string | null;
  threshold_count: number;
  window_minutes: number;
  subscriber_user_ids: string[] | null;
  last_raised_at?: string | null;
  last_dedup_key?: string | null;
  created_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface PlannedDenialAlert {
  subscriptionId: string;
  subscriptionName: string;
  nodeId: string;
  nodeLabel: string;
  source: DenialSource | null;
  stage: string | null;
  windowMinutes: number;
  thresholdCount: number;
  /** Refusals matched inside the window. */
  matchedCount: number;
  /** Newest matching refusal — what the operator should look at first. */
  latest: AuditDenialEntry;
  /** The distinct refusal reasons seen in the burst, newest first. */
  reasons: string[];
  subscriberUserIds: string[];
  dedupKey: string;
}

// ---------------------------------------------------------------------------
// Validation — mirrored by the database CHECK constraints.
// ---------------------------------------------------------------------------

export const NAME_MAX_LENGTH = 120;
export const THRESHOLD_MIN = 1;
export const THRESHOLD_MAX = 1000;
export const WINDOW_MIN_MINUTES = 1;
export const WINDOW_MAX_MINUTES = 10_080; // 7 days
export const MAX_SUBSCRIBERS = 50;

export const DENIAL_SOURCES: DenialSource[] = ["gateway", "permission"];

export const DENIAL_SOURCE_LABELS: Record<DenialSource, string> = {
  gateway: "Gateway refusals",
  permission: "Permission denials",
};

export type DenialAlertField =
  | "name"
  | "nodeId"
  | "source"
  | "stage"
  | "thresholdCount"
  | "windowMinutes"
  | "subscriberUserIds";

export type DenialAlertErrors = Partial<Record<DenialAlertField, string>>;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isDenialSource(value: unknown): value is DenialSource {
  return typeof value === "string" && (DENIAL_SOURCES as string[]).includes(value);
}

export interface DenialAlertDraft {
  name?: string;
  nodeId?: string;
  source?: unknown;
  stage?: string | null;
  thresholdCount?: number;
  windowMinutes?: number;
  subscriberUserIds?: string[];
}

/** Pure: field-level validation. Empty object means the rule is safe to store. */
export function validateDenialAlert(draft: DenialAlertDraft): DenialAlertErrors {
  const errors: DenialAlertErrors = {};

  const name = (draft.name ?? "").trim();
  if (!name) errors.name = "Give the subscription a name.";
  else if (name.length > NAME_MAX_LENGTH)
    errors.name = `Keep the name under ${NAME_MAX_LENGTH} characters.`;

  if (!(draft.nodeId ?? "").trim()) errors.nodeId = "A watched object is required.";

  if (draft.source !== null && draft.source !== undefined && !isDenialSource(draft.source)) {
    errors.source = "Unknown refusal source.";
  }

  if (draft.stage !== null && draft.stage !== undefined && draft.stage.length > 120) {
    errors.stage = "Stage filter is too long.";
  }

  const count = draft.thresholdCount;
  if (typeof count !== "number" || !Number.isInteger(count)) {
    errors.thresholdCount = "Enter a whole number of refusals.";
  } else if (count < THRESHOLD_MIN || count > THRESHOLD_MAX) {
    errors.thresholdCount = `Must be between ${THRESHOLD_MIN} and ${THRESHOLD_MAX}.`;
  }

  const window = draft.windowMinutes;
  if (typeof window !== "number" || !Number.isInteger(window)) {
    errors.windowMinutes = "Enter a whole number of minutes.";
  } else if (window < WINDOW_MIN_MINUTES || window > WINDOW_MAX_MINUTES) {
    errors.windowMinutes = `Must be between ${WINDOW_MIN_MINUTES} and ${WINDOW_MAX_MINUTES} minutes.`;
  }

  const subs = draft.subscriberUserIds;
  if (!Array.isArray(subs) || subs.length === 0) {
    errors.subscriberUserIds = "Add at least one operator to notify.";
  } else if (subs.length > MAX_SUBSCRIBERS) {
    errors.subscriberUserIds = `At most ${MAX_SUBSCRIBERS} operators per subscription.`;
  } else if (subs.some((id) => typeof id !== "string" || !UUID_RE.test(id))) {
    errors.subscriberUserIds = "Operator ids must be valid user identifiers.";
  }

  return errors;
}

export function isDenialAlertValid(draft: DenialAlertDraft): boolean {
  return Object.keys(validateDenialAlert(draft)).length === 0;
}

/** Pure: fold a stored row into a subscription, or null when it cannot be trusted. */
export function rowToSubscription(
  row: DenialAlertSubscriptionRow | null | undefined,
): DenialAlertSubscription | null {
  if (!row?.id || !row.node_id) return null;
  const strings = (v: string[] | null | undefined) =>
    (v ?? []).filter((s): s is string => typeof s === "string" && s.length > 0);

  const sub: DenialAlertSubscription = {
    id: row.id,
    name: row.name ?? "Untitled subscription",
    enabled: row.enabled !== false,
    nodeId: row.node_id,
    nodeLabel: row.node_label ?? row.node_id,
    scope: {
      subjects: strings(row.subjects),
      prefixes: strings(row.prefixes),
      domains: strings(row.domains),
    },
    source: isDenialSource(row.source) ? row.source : null,
    stage: row.stage && row.stage.length > 0 ? row.stage : null,
    thresholdCount: Number(row.threshold_count ?? 1),
    windowMinutes: Number(row.window_minutes ?? 15),
    subscriberUserIds: strings(row.subscriber_user_ids),
    lastRaisedAt: row.last_raised_at ?? null,
    lastDedupKey: row.last_dedup_key ?? null,
  };

  if (
    !isDenialAlertValid({
      name: sub.name,
      nodeId: sub.nodeId,
      source: sub.source,
      stage: sub.stage,
      thresholdCount: sub.thresholdCount,
      windowMinutes: sub.windowMinutes,
      subscriberUserIds: sub.subscriberUserIds,
    })
  ) {
    return null;
  }
  return sub;
}

export function rowsToSubscriptions(
  rows: DenialAlertSubscriptionRow[] | null | undefined,
): DenialAlertSubscription[] {
  return (rows ?? [])
    .map(rowToSubscription)
    .filter((s): s is DenialAlertSubscription => s !== null);
}

// ---------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------

/** Pure: does one refusal fall inside this subscription's declared interest? */
export function matchesSubscription(
  denial: AuditDenialEntry,
  sub: DenialAlertSubscription,
  windowStart: Date,
): boolean {
  if (Date.parse(denial.at) < windowStart.getTime()) return false;
  if (sub.source !== null && denial.source !== sub.source) return false;
  if (sub.stage !== null && denial.stage !== sub.stage) return false;
  return true;
}

export function dedupKeyFor(
  sub: DenialAlertSubscription,
  latest: AuditDenialEntry,
  matchedCount: number,
): string {
  return `cosmos.denial.alert:${sub.id}:${latest.id}:${matchedCount}`;
}

export interface PlanDenialOptions {
  now?: Date;
}

/**
 * Pure: which denial alerts one subscription owes right now, given the
 * refusals already gathered for its scope.
 *
 * Disabled subscriptions, subscriptions with no operators, and bursts under
 * the declared threshold stay silent. A burst that has already raised (same
 * dedup key) stays silent too, so re-evaluation is safe to run on any cadence.
 */
export function planDenialAlert(
  sub: DenialAlertSubscription,
  denials: AuditDenialEntry[],
  options: PlanDenialOptions = {},
): PlannedDenialAlert | null {
  if (!sub.enabled || sub.subscriberUserIds.length === 0) return null;

  const now = options.now ?? new Date();
  const windowStart = new Date(now.getTime() - sub.windowMinutes * 60_000);

  const matched = denials
    .filter((d) => matchesSubscription(d, sub, windowStart))
    .sort((a, b) => b.at.localeCompare(a.at));

  if (matched.length < sub.thresholdCount) return null;

  const latest = matched[0]!;
  const dedupKey = dedupKeyFor(sub, latest, matched.length);
  if (sub.lastDedupKey === dedupKey) return null;

  return {
    subscriptionId: sub.id,
    subscriptionName: sub.name,
    nodeId: sub.nodeId,
    nodeLabel: sub.nodeLabel,
    source: sub.source,
    stage: sub.stage,
    windowMinutes: sub.windowMinutes,
    thresholdCount: sub.thresholdCount,
    matchedCount: matched.length,
    latest,
    reasons: [...new Set(matched.map((d) => d.reason))].slice(0, 8),
    subscriberUserIds: sub.subscriberUserIds,
    dedupKey,
  };
}

/** Human-readable one-liner describing what a subscription watches. */
export function describeSubscription(sub: DenialAlertSubscription): string {
  const parts = [
    `${sub.thresholdCount} refusal${sub.thresholdCount === 1 ? "" : "s"} in ${sub.windowMinutes}m`,
  ];
  if (sub.source) parts.push(DENIAL_SOURCE_LABELS[sub.source].toLowerCase());
  if (sub.stage) parts.push(`stage: ${sub.stage}`);
  return parts.join(" · ");
}
