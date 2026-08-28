/**
 * Webhook Registry — pure query/planning layer.
 *
 * This module owns NO storage. It is a projection vocabulary over the canonical
 * integration tables:
 *   receipts  = public.integration_inbound_events   (immutable inbound evidence)
 *   work      = public.integration_outbox           (outbound / replay work)
 *   attempts  = public.integration_outbox_attempts  (per-attempt evidence)
 *
 * "Webhook Registry" is the operator-facing name for that projection. It is not
 * a second receipt database, and nothing here rewrites canonical evidence.
 */

/**
 * Truthful verification vocabulary.
 *
 * Atlas verifies inbound webhooks against exactly ONE configured secret per
 * direction (see signature.ts / config.ts). There is no candidate-secret or
 * rotation lookup, so `no_matching_secret` has no precise meaning here and is
 * deliberately NOT part of this taxonomy. The nearest real states are
 * `invalid_signature` (secret present, signature did not match) and
 * `secret_not_configured` (Atlas has no secret to verify against).
 */
export const VERIFICATION_OUTCOMES = [
  "verified",
  "missing_headers",
  "unsupported_signature_version",
  "malformed_timestamp",
  "stale_timestamp",
  "future_timestamp",
  "invalid_signature",
  "secret_not_configured",
  "unknown",
] as const;
export type VerificationOutcome = (typeof VERIFICATION_OUTCOMES)[number];

/** Secret-mismatch alert condition, expressed in the real vocabulary. */
export const SECRET_MISMATCH_OUTCOMES: readonly VerificationOutcome[] = [
  "invalid_signature",
  "secret_not_configured",
];

/**
 * Derive the outcome from the stored `verification` jsonb without ever reading
 * secret material. Stored rows only exist for requests that already passed
 * verification, so a well-formed record projects as `verified`; anything else
 * is typed explicitly rather than guessed.
 */
export function projectVerificationOutcome(verification: unknown): VerificationOutcome {
  if (!verification || typeof verification !== "object") return "unknown";
  const v = verification as Record<string, unknown>;
  if (typeof v["failure"] === "string") {
    const failure = v["failure"] as VerificationOutcome;
    return (VERIFICATION_OUTCOMES as readonly string[]).includes(failure) ? failure : "unknown";
  }
  if (typeof v["verified_at"] === "string" && v["verified_at"]) return "verified";
  return "unknown";
}

export const SORTABLE_COLUMNS = [
  "received_at",
  "occurred_at",
  "event_type",
  "event_id",
  "delivery_id",
  "event_version",
  "tenant_ref",
  "processing_state",
] as const;
export type SortColumn = (typeof SORTABLE_COLUMNS)[number];

export interface RegistryQuery {
  eventId: string | null;
  deliveryId: string | null;
  eventType: string | null;
  eventVersion: number | null;
  correlationId: string | null;
  tenantRef: string | null;
  peer: string | null;
  processingState: string | null;
  verificationOutcome: VerificationOutcome | null;
  /**
   * Typed absence: the canonical receipt schema stores no payload hash column,
   * so hash filtering is unavailable rather than silently ignored.
   */
  payloadHash: string | null;
  receivedFrom: string | null;
  receivedTo: string | null;
  sort: SortColumn;
  direction: "asc" | "desc";
  page: number;
  pageSize: number;
}

const UUID_RE = /^[0-9a-fA-F-]{8,36}$/;
const TOKEN_RE = /^[A-Za-z0-9_.:-]{1,128}$/;

function token(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return TOKEN_RE.test(trimmed) ? trimmed : null;
}

function uuidish(value: unknown): string | null {
  const t = token(value);
  return t && UUID_RE.test(t) ? t : null;
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export const MAX_PAGE_SIZE = 100;

/** Crafted input is rejected into `null`, never interpolated into a query. */
export function parseRegistryQuery(input: Record<string, unknown> | undefined): RegistryQuery {
  const raw = input ?? {};
  const sort = SORTABLE_COLUMNS.includes(raw["sort"] as SortColumn)
    ? (raw["sort"] as SortColumn)
    : "received_at";
  const outcome = VERIFICATION_OUTCOMES.includes(raw["verificationOutcome"] as VerificationOutcome)
    ? (raw["verificationOutcome"] as VerificationOutcome)
    : null;
  const version = Number(raw["eventVersion"]);
  return {
    eventId: uuidish(raw["eventId"]),
    deliveryId: token(raw["deliveryId"]),
    eventType: token(raw["eventType"]),
    eventVersion: Number.isInteger(version) && version > 0 ? version : null,
    correlationId: uuidish(raw["correlationId"]),
    tenantRef: token(raw["tenantRef"]),
    peer: token(raw["peer"]),
    processingState: token(raw["processingState"]),
    verificationOutcome: outcome,
    payloadHash: token(raw["payloadHash"]),
    receivedFrom: isoOrNull(raw["receivedFrom"]),
    receivedTo: isoOrNull(raw["receivedTo"]),
    sort,
    direction: raw["direction"] === "asc" ? "asc" : "desc",
    page: Math.max(0, Math.min(Number(raw["page"]) || 0, 500)),
    pageSize: Math.max(1, Math.min(Number(raw["pageSize"]) || 25, MAX_PAGE_SIZE)),
  };
}

/** Query params for reproducible operator links. */
export function serialiseRegistryQuery(query: RegistryQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === "" || value === undefined) continue;
    params.set(key, String(value));
  }
  return params.toString();
}

// ---------------------------------------------------------------------------
// Bulk replay planning (pure). Mutation lives in registry.server.ts.
// ---------------------------------------------------------------------------

export type ReplayClass =
  | "eligible"
  | "already_satisfied"
  | "blocked"
  | "rate_limited"
  | "unavailable";

export interface ReplayCandidate {
  id: string;
  tenant_ref: string | null;
  status: string;
  attempt_count: number;
  max_attempts: number;
}

export interface ReplayPlanLimits {
  /** Hard ceiling for one bulk request, across all tenants. */
  globalLimit: number;
  /** Ceiling per tenant_ref (and per untyped-tenant bucket) within one request. */
  perTenantLimit: number;
  /** Bounded sample returned to the operator in a dry run. */
  sampleSize: number;
}

export const DEFAULT_REPLAY_LIMITS: ReplayPlanLimits = {
  globalLimit: 50,
  perTenantLimit: 20,
  sampleSize: 10,
};

export interface ReplayPlan {
  limits: ReplayPlanLimits;
  classified: Array<{ id: string; tenant: string; klass: ReplayClass; reason: string }>;
  counts: Record<ReplayClass, number>;
  eligibleIds: string[];
  sample: Array<{ id: string; tenant: string; klass: ReplayClass; reason: string }>;
}

export function planBulkReplay(
  candidates: ReplayCandidate[],
  limits: ReplayPlanLimits = DEFAULT_REPLAY_LIMITS,
): ReplayPlan {
  const counts: Record<ReplayClass, number> = {
    eligible: 0,
    already_satisfied: 0,
    blocked: 0,
    rate_limited: 0,
    unavailable: 0,
  };
  const perTenant = new Map<string, number>();
  let globalUsed = 0;
  const classified: ReplayPlan["classified"] = [];

  for (const candidate of candidates) {
    const tenant = candidate.tenant_ref ?? "(tenant unknown)";
    let klass: ReplayClass;
    let reason: string;

    if (candidate.status === "delivered") {
      klass = "already_satisfied";
      reason = "delivery already succeeded";
    } else if (candidate.status === "delivering") {
      klass = "blocked";
      reason = "delivery in flight";
    } else if (candidate.attempt_count >= candidate.max_attempts && candidate.status !== "dead_letter") {
      klass = "blocked";
      reason = "attempt budget exhausted";
    } else if (globalUsed >= limits.globalLimit) {
      klass = "rate_limited";
      reason = `global limit ${limits.globalLimit} reached`;
    } else if ((perTenant.get(tenant) ?? 0) >= limits.perTenantLimit) {
      klass = "rate_limited";
      reason = `tenant limit ${limits.perTenantLimit} reached`;
    } else {
      klass = "eligible";
      reason = `status ${candidate.status}`;
      globalUsed += 1;
      perTenant.set(tenant, (perTenant.get(tenant) ?? 0) + 1);
    }

    counts[klass] += 1;
    classified.push({ id: candidate.id, tenant, klass, reason });
  }

  return {
    limits,
    classified,
    counts,
    eligibleIds: classified.filter((c) => c.klass === "eligible").map((c) => c.id),
    sample: classified.slice(0, limits.sampleSize),
  };
}

/**
 * Deterministic idempotency key for a bulk replay request. The same operator
 * asking for the same set within the same minute cannot queue duplicate work.
 */
export function bulkReplayIdempotencyKey(input: {
  actorRef: string;
  outboxIds: string[];
  at: Date;
}): string {
  const minute = new Date(Math.floor(input.at.getTime() / 60_000) * 60_000).toISOString();
  const ids = [...input.outboxIds].sort().join(",");
  let hash = 0x811c9dc5;
  for (const ch of `${input.actorRef}|${minute}|${ids}`) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `integration.homeflow.bulk_replay:${hash.toString(16).padStart(8, "0")}`;
}
