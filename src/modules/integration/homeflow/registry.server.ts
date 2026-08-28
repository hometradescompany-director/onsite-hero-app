/**
 * Webhook Registry — server-side query and bulk replay execution.
 *
 * Canonical evidence stays in integration_inbound_events / integration_outbox /
 * integration_outbox_attempts. Nothing here writes to the inbound receipt table.
 */
import {
  bulkReplayIdempotencyKey,
  DEFAULT_REPLAY_LIMITS,
  planBulkReplay,
  projectVerificationOutcome,
  type RegistryQuery,
  type ReplayCandidate,
  type ReplayPlan,
} from "./registry";

type Db = { from: (table: string) => any };

export interface RegistryRow {
  id: string;
  peer: string;
  received_at: string;
  occurred_at: string;
  event_id: string;
  event_type: string;
  event_version: number;
  delivery_id: string;
  correlation_id: string;
  causation_id: string | null;
  tenant_ref: string | null;
  subject_type: string;
  subject_id: string;
  purpose: string;
  processing_state: string;
  verification_outcome: string;
  /** Typed absence — no payload-hash column exists on the canonical receipt. */
  payload_hash: null;
}

export interface RegistryPage {
  rows: RegistryRow[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  /** Filters the canonical schema cannot honestly serve, surfaced, not ignored. */
  unavailableFilters: Array<{ filter: string; reason: string }>;
  appliedQuery: RegistryQuery;
}

const SELECT =
  "id,peer,received_at,occurred_at,event_id,event_type,event_version,delivery_id,correlation_id,causation_id,tenant_ref,subject_type,subject_id,purpose,processing_state,verification";

export async function queryWebhookRegistry(db: Db, query: RegistryQuery): Promise<RegistryPage> {
  let q = db.from("integration_inbound_events").select(SELECT);

  if (query.eventId) q = q.eq("event_id", query.eventId);
  if (query.deliveryId) q = q.eq("delivery_id", query.deliveryId);
  if (query.eventType) q = q.eq("event_type", query.eventType);
  if (query.eventVersion !== null) q = q.eq("event_version", query.eventVersion);
  if (query.correlationId) q = q.eq("correlation_id", query.correlationId);
  if (query.tenantRef) q = q.eq("tenant_ref", query.tenantRef);
  if (query.peer) q = q.eq("peer", query.peer);
  if (query.processingState) q = q.eq("processing_state", query.processingState);
  if (query.receivedFrom) q = q.gte("received_at", query.receivedFrom);
  if (query.receivedTo) q = q.lte("received_at", query.receivedTo);

  const from = query.page * query.pageSize;
  // One extra row gives has-more semantics without an expensive exact count.
  q = q.order(query.sort, { ascending: query.direction === "asc" }).range(from, from + query.pageSize);

  const { data, error } = await q;
  if (error) throw new Error(error.message);

  let rows: RegistryRow[] = ((data ?? []) as any[]).map((row) => ({
    id: row.id,
    peer: row.peer,
    received_at: row.received_at,
    occurred_at: row.occurred_at,
    event_id: row.event_id,
    event_type: row.event_type,
    event_version: row.event_version,
    delivery_id: row.delivery_id,
    correlation_id: row.correlation_id,
    causation_id: row.causation_id ?? null,
    tenant_ref: row.tenant_ref ?? null,
    subject_type: row.subject_type,
    subject_id: row.subject_id,
    purpose: row.purpose,
    processing_state: row.processing_state,
    verification_outcome: projectVerificationOutcome(row.verification),
    payload_hash: null,
  }));

  // Verification outcome is derived from the stored jsonb, so it is filtered
  // after projection rather than pretending the database can index it today.
  if (query.verificationOutcome) {
    rows = rows.filter((r) => r.verification_outcome === query.verificationOutcome);
  }

  const hasMore = rows.length > query.pageSize;
  if (hasMore) rows = rows.slice(0, query.pageSize);

  const unavailableFilters: RegistryPage["unavailableFilters"] = [];
  if (query.payloadHash) {
    unavailableFilters.push({
      filter: "payloadHash",
      reason: "canonical receipt schema stores no payload hash column; filter not applied",
    });
  }
  if (query.verificationOutcome) {
    unavailableFilters.push({
      filter: "verificationOutcome",
      reason: "derived from verification jsonb and filtered per page, not server-indexed",
    });
  }

  return { rows, page: query.page, pageSize: query.pageSize, hasMore, unavailableFilters, appliedQuery: query };
}

/** Lineage for one receipt: the outbound work and attempts it caused. */
export async function readReceiptLineage(db: Db, correlationId: string) {
  const outbox = await db
    .from("integration_outbox")
    .select("id,delivery_id,event_type,status,attempt_count,max_attempts,next_attempt_at,last_error_category,delivered_at,tenant_ref")
    .eq("correlation_id", correlationId)
    .order("created_at", { ascending: true })
    .limit(25);
  const ids = ((outbox.data ?? []) as any[]).map((r) => r.id);
  const attempts = ids.length
    ? await db
        .from("integration_outbox_attempts")
        .select("id,outbox_id,attempt_number,attempted_at,outcome,status_code,error_category,triggered_by,replay_of")
        .in("outbox_id", ids)
        .order("attempt_number", { ascending: true })
        .limit(200)
    : { data: [] };
  return { outbox: (outbox.data ?? []) as any[], attempts: (attempts.data ?? []) as any[] };
}

async function loadCandidates(db: Db, outboxIds: string[]): Promise<ReplayCandidate[]> {
  if (!outboxIds.length) return [];
  const { data, error } = await db
    .from("integration_outbox")
    .select("id,tenant_ref,status,attempt_count,max_attempts")
    .in("id", outboxIds.slice(0, 500));
  if (error) throw new Error(error.message);
  return (data ?? []) as ReplayCandidate[];
}

export interface BulkReplayResult {
  mode: "dry_run" | "queued";
  idempotencyKey: string;
  plan: ReplayPlan;
  queued: number;
  duplicateRequest: boolean;
  note: string;
}

/**
 * Dry run performs ZERO mutation. The confirmed path records the bulk request
 * on the event spine first — the unique dedup key is the idempotency lock —
 * then queues eligible work through the existing outbox semantics.
 */
export async function runBulkReplay(input: {
  db: Db;
  outboxIds: string[];
  actorRef: string;
  dryRun: boolean;
  now?: Date;
}): Promise<BulkReplayResult> {
  const now = input.now ?? new Date();
  const candidates = await loadCandidates(input.db, input.outboxIds);
  const plan = planBulkReplay(candidates, DEFAULT_REPLAY_LIMITS);
  const idempotencyKey = bulkReplayIdempotencyKey({
    actorRef: input.actorRef,
    outboxIds: input.outboxIds,
    at: now,
  });

  if (input.dryRun) {
    return {
      mode: "dry_run",
      idempotencyKey,
      plan,
      queued: 0,
      duplicateRequest: false,
      note: "Preview only — no rows were written.",
    };
  }

  const claim = await input.db
    .from("system_events")
    .insert({
      name: "integration.homeflow.bulk_replay_requested",
      pillar: "operations",
      cell_kind: "integration_peer",
      cell_id: "homeflow",
      occurred_at: now.toISOString(),
      dedup_key: idempotencyKey,
      payload: {
        actor_ref: input.actorRef,
        requested: input.outboxIds.length,
        eligible: plan.eligibleIds.length,
        counts: plan.counts,
        limits: plan.limits,
      },
    })
    .select("id")
    .maybeSingle();

  if (claim.error) {
    return {
      mode: "queued",
      idempotencyKey,
      plan,
      queued: 0,
      duplicateRequest: true,
      note: "An identical bulk replay request is already recorded for this minute; no duplicate work queued.",
    };
  }

  if (!plan.eligibleIds.length) {
    return { mode: "queued", idempotencyKey, plan, queued: 0, duplicateRequest: false, note: "No eligible deliveries." };
  }

  // Queue through the canonical outbox: reset the schedule, never rewrite evidence.
  const { error } = await input.db
    .from("integration_outbox")
    .update({ status: "pending", next_attempt_at: now.toISOString(), updated_at: now.toISOString() })
    .in("id", plan.eligibleIds);
  if (error) throw new Error(error.message);

  return {
    mode: "queued",
    idempotencyKey,
    plan,
    queued: plan.eligibleIds.length,
    duplicateRequest: false,
    note: "Queued through the existing outbox scheduler; the drain worker performs delivery.",
  };
}
