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

/**
 * Outbound wire shape. Swarm's ingress (Swarm-Home-Hub PR #416,
 * POST /swarm-home/events) reads `handoff_contract`, `work_kind` and
 * `parameters` at the envelope's top level; `payload` is kept so the same
 * envelope stays a valid atlas-event/v1 body (Swarm treats it as unknown,
 * non-authoritative).
 */
export interface WorkRequestEnvelope extends EventIngestRequest {
  handoff_contract: typeof SWARM_HANDOFF_CONTRACT;
  work_kind: string;
  parameters: Record<string, unknown>;
}

/** Build and validate the outbound envelope. Throws EventContractError on PII. */
export function buildWorkRequest(input: WorkRequestInput): WorkRequestEnvelope {
  if (!WORK_KIND_PATTERN.test(input.work_kind)) {
    throw new Error("work_kind must be a lowercase dotted identifier");
  }
  const parameters = { ...(input.parameters ?? {}) };
  const base = parseEventIngest({
    contract: EVENT_INGEST_CONTRACT,
    event_id: input.event_id,
    name: WORK_REQUESTED_EVENT,
    occurred_at: input.occurred_at,
    subject_ref: input.subject_ref,
    // Parameters sit at the payload's top level so the atlas-event/v1 PII
    // scan sees every key; envelope keys win over any colliding parameter.
    payload: {
      ...parameters,
      handoff_contract: SWARM_HANDOFF_CONTRACT,
      work_kind: input.work_kind,
    },
  });
  return { ...base, handoff_contract: SWARM_HANDOFF_CONTRACT, work_kind: input.work_kind, parameters };
}

/** Swarm's synchronous 202 acknowledgement (PR #416). */
export interface SwarmIngressAck {
  accepted: boolean;
  correlation_id: string;
  correlation_matches: boolean;
  refusal_reason: string | null;
  /** Swarm's inline result, JSON-encoded so it crosses the server-function boundary. */
  result_json: string | null;
}

/** Read Swarm's response body; null when it is not a well-formed acknowledgement. */
export function readSwarmIngressAck(eventId: string, body: unknown): SwarmIngressAck | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  if (b["ok"] !== true || typeof b["accepted"] !== "boolean" || typeof b["correlation_id"] !== "string") return null;
  const refusal = b["refusal"] as Record<string, unknown> | undefined;
  return {
    accepted: b["accepted"] as boolean,
    correlation_id: b["correlation_id"] as string,
    correlation_matches: (b["correlation_id"] as string).toLowerCase() === eventId.toLowerCase(),
    refusal_reason: typeof refusal?.["reason"] === "string" ? (refusal["reason"] as string) : null,
    result_json: b["result"] === undefined ? null : JSON.stringify(b["result"]),
  };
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
