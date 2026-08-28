/**
 * Durable acceptance of a verified HomeFlow envelope.
 *
 * Acceptance is: dedupe → store immutable envelope + verification → append the
 * spine/provenance record → enqueue the outbound acknowledgement. Substantial
 * processing happens later, off the request path.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildOutboundEnvelope,
  inboundDedupKey,
  type IntegrationEnvelope,
  type OutboundEventType,
} from "./envelope";

export interface AcceptanceResult {
  outcome: "accepted" | "duplicate";
  inboundId: string;
  ackDeliveryId: string | null;
}

type Db = SupabaseClient | { from: (table: string) => any };

export async function enqueueOutbound(
  db: Db,
  input: {
    eventType: OutboundEventType;
    subjectType: string;
    subjectId: string;
    correlationId: string;
    causationId: string | null;
    tenantRef?: string | null;
    purpose: string;
    data: Record<string, unknown>;
  },
): Promise<{ id: string; deliveryId: string } | null> {
  const envelope = buildOutboundEnvelope(input);
  const inserted = await (db as any)
    .from("integration_outbox")
    .insert({
      peer: "homeflow",
      event_id: envelope.event_id,
      event_type: envelope.event_type,
      correlation_id: envelope.correlation_id,
      causation_id: envelope.causation_id,
      subject_type: envelope.subject_type,
      subject_id: envelope.subject_id,
      tenant_ref: envelope.tenant_ref,
      envelope,
    })
    .select("id,delivery_id")
    .single();
  if (inserted.error) throw new Error(inserted.error.message);
  return { id: inserted.data.id as string, deliveryId: inserted.data.delivery_id as string };
}

export async function acceptInboundEnvelope(
  db: Db,
  envelope: IntegrationEnvelope,
  verification: { deliveryId: string; signatureVersion: string; verifiedAt: string; toleranceSeconds: number },
): Promise<AcceptanceResult> {
  const dedupKey = inboundDedupKey(envelope);

  const existing = await (db as any)
    .from("integration_inbound_events")
    .select("id")
    .eq("dedup_key", dedupKey)
    .maybeSingle();
  if (existing.error) throw new Error(existing.error.message);
  if (existing.data) {
    return { outcome: "duplicate", inboundId: existing.data.id as string, ackDeliveryId: null };
  }

  const insert = await (db as any)
    .from("integration_inbound_events")
    .insert({
      peer: "homeflow",
      dedup_key: dedupKey,
      delivery_id: verification.deliveryId,
      event_id: envelope.event_id,
      event_type: envelope.event_type,
      event_version: envelope.event_version,
      occurred_at: envelope.occurred_at,
      correlation_id: envelope.correlation_id,
      // An unresolvable causal link stays null rather than being invented.
      causation_id: envelope.causation_id,
      subject_type: envelope.subject_type,
      subject_id: envelope.subject_id,
      tenant_ref: envelope.tenant_ref,
      actor_ref: envelope.actor_ref,
      purpose: envelope.purpose,
      permission_context: envelope.permission_context,
      provenance: envelope.provenance,
      envelope,
      verification,
      processing_state: "accepted",
    })
    .select("id")
    .single();

  if (insert.error) {
    const raced = await (db as any)
      .from("integration_inbound_events")
      .select("id")
      .eq("dedup_key", dedupKey)
      .maybeSingle();
    if (raced.data) {
      return { outcome: "duplicate", inboundId: raced.data.id as string, ackDeliveryId: null };
    }
    throw new Error(insert.error.message);
  }

  const inboundId = insert.data.id as string;

  const ackType: OutboundEventType =
    envelope.event_type === "homeflow.sync.requested" ? "atlas.sync.acknowledged" : "atlas.event.accepted";

  const ack = await enqueueOutbound(db, {
    eventType: ackType,
    subjectType: envelope.subject_type,
    subjectId: envelope.subject_id,
    correlationId: envelope.correlation_id,
    causationId: envelope.event_id,
    tenantRef: envelope.tenant_ref,
    purpose: envelope.purpose,
    data: {
      accepted_event_id: envelope.event_id,
      accepted_event_type: envelope.event_type,
      atlas_inbound_id: inboundId,
      state: "accepted",
    },
  });

  // Spine record. Payload carries references, never the raw envelope body.
  await (db as any).from("system_events").insert({
    name: "integration.homeflow.inbound_accepted",
    pillar: "intelligence",
    cell_kind: "integration_peer",
    cell_id: "homeflow",
    occurred_at: envelope.occurred_at,
    dedup_key: `integration:${dedupKey}`,
    payload: {
      inbound_id: inboundId,
      event_id: envelope.event_id,
      event_type: envelope.event_type,
      correlation_id: envelope.correlation_id,
      causation_id: envelope.causation_id,
      subject_type: envelope.subject_type,
      purpose: envelope.purpose,
      provenance: envelope.provenance,
    },
  });

  return { outcome: "accepted", inboundId, ackDeliveryId: ack?.deliveryId ?? null };
}
