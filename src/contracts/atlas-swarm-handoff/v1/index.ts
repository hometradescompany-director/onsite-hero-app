/**
 * atlas-swarm-handoff/v1 — the smallest Atlas -> Swarm work hand-off,
 * expressed entirely in the existing atlas-event/v1 envelope.
 *
 * Outbound: Atlas posts an `atlas.work.requested` atlas-event/v1 envelope to
 * Swarm. Inbound: Swarm returns `swarm.work.result` through the existing
 * Atlas Gateway event ingest (/api/public/v1/events), carrying the request's
 * event_id as `payload.correlation_event_id`. Atlas links the two by that id.
 *
 * Connection never implies authority: the request carries no grant, and the
 * result is evidence, not a command. Opaque references only — the same PII
 * scan as atlas-event/v1 applies to both directions.
 */
import {
  EVENT_INGEST_CONTRACT,
  parseEventIngest,
  type EventIngestRequest,
} from "@/modules/gateway/lib/event-ingest";

export const SWARM_HANDOFF_CONTRACT = "atlas-swarm-handoff/v1" as const;
export const WORK_REQUESTED_EVENT = "atlas.work.requested" as const;
export const WORK_RESULT_EVENT = "swarm.work.result" as const;
export const WORK_KIND_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+){0,3}$/;
export const RESULT_OUTCOMES = ["completed", "refused", "failed"] as const;
export type WorkResultOutcome = (typeof RESULT_OUTCOMES)[number];

export interface WorkRequestInput {
  event_id: string;
  occurred_at: string;
  work_kind: string;
  subject_ref: string;
  /** Free-form, PII-free parameters. Scanned by the atlas-event/v1 boundary. */
  parameters?: Record<string, unknown>;
}

/** Build and validate the outbound envelope. Throws EventContractError on PII. */
export function buildWorkRequest(input: WorkRequestInput): EventIngestRequest {
  if (!WORK_KIND_PATTERN.test(input.work_kind)) {
    throw new Error("work_kind must be a lowercase dotted identifier");
  }
  return parseEventIngest({
    contract: EVENT_INGEST_CONTRACT,
    event_id: input.event_id,
    name: WORK_REQUESTED_EVENT,
    occurred_at: input.occurred_at,
    subject_ref: input.subject_ref,
    // Parameters sit at the payload's top level so the atlas-event/v1 PII
    // scan sees every key; envelope keys win over any colliding parameter.
    payload: {
      ...(input.parameters ?? {}),
      handoff_contract: SWARM_HANDOFF_CONTRACT,
      work_kind: input.work_kind,
    },
  });
}

export interface WorkResultEvidence {
  correlation_event_id: string;
  outcome: WorkResultOutcome;
  result_event_id: string;
  occurred_at: string;
}

/** Read a stored inbound event body as result evidence, or null if it is not one. */
export function readWorkResult(
  name: string,
  eventId: string,
  occurredAt: string,
  body: Record<string, unknown> | null | undefined,
): WorkResultEvidence | null {
  if (name !== WORK_RESULT_EVENT || !body) return null;
  const correlation = body["correlation_event_id"];
  const outcome = body["outcome"];
  if (typeof correlation !== "string") return null;
  if (!RESULT_OUTCOMES.includes(outcome as WorkResultOutcome)) return null;
  return {
    correlation_event_id: correlation.toLowerCase(),
    outcome: outcome as WorkResultOutcome,
    result_event_id: eventId,
    occurred_at: occurredAt,
  };
}
