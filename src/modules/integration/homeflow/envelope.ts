/**
 * Atlas ↔ HomeFlow integration envelope — versioned, pure, inspectable.
 *
 * Atlas and HomeFlow are separate implementations. This envelope is the only
 * shared shape. It carries identity, causality, purpose and provenance; it
 * never carries secrets, credentials, or unrestricted personal records.
 */

export const INTEGRATION_ENVELOPE_CONTRACT = "atlas-homeflow-integration/v1" as const;
export const SUPPORTED_ENVELOPE_VERSIONS = [1] as const;

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Inbound event types Atlas accepts from HomeFlow in v1. */
export const INBOUND_EVENT_TYPES = [
  "homeflow.submission.created",
  "homeflow.pathway.selected",
  "homeflow.photo.uploaded",
  "homeflow.photo.analysis.completed",
  "homeflow.project.updated",
  "homeflow.sync.requested",
] as const;
export type InboundEventType = (typeof INBOUND_EVENT_TYPES)[number];

/** Outbound event types Atlas may emit to HomeFlow in v1. */
export const OUTBOUND_EVENT_TYPES = [
  "atlas.event.accepted",
  "atlas.sync.acknowledged",
  "atlas.processing.completed",
  "atlas.processing.refused",
  "atlas.finding.created",
  "atlas.alert.created",
  "atlas.project-state.updated",
  "atlas.resync.requested",
] as const;
export type OutboundEventType = (typeof OUTBOUND_EVENT_TYPES)[number];

/** Field names that must never cross the boundary inside an envelope payload. */
export const FORBIDDEN_PAYLOAD_FIELDS = [
  "password", "secret", "token", "access_token", "refresh_token", "api_key",
  "authorization", "signature", "private_key", "credential", "credentials",
  "email", "phone", "full_name", "first_name", "last_name",
  "address_line1", "formatted_address", "street", "postcode",
  "latitude", "longitude", "lat", "lng", "coordinates",
] as const;

export interface EnvelopeProvenance {
  origin: string;
  transformations: string[];
  evidence_refs: string[];
  schema_version: string;
}

export interface IntegrationEnvelope {
  contract: typeof INTEGRATION_ENVELOPE_CONTRACT;
  event_id: string;
  event_type: string;
  event_version: number;
  occurred_at: string;
  source: "atlas" | "homeflow";
  destination: "atlas" | "homeflow";
  subject_type: string;
  subject_id: string;
  correlation_id: string;
  /** Unknown causal links stay null. Atlas never invents attribution. */
  causation_id: string | null;
  idempotency_key: string;
  actor_ref: string | null;
  tenant_ref: string | null;
  purpose: string;
  permission_context: string[];
  provenance: EnvelopeProvenance;
  data: Record<string, unknown>;
}

export type EnvelopeErrorKind =
  | "invalid_envelope"
  | "unsupported_version"
  | "unsupported_event_type"
  | "privacy_refusal";

export class EnvelopeError extends Error {
  readonly kind: EnvelopeErrorKind;
  readonly status: number;
  readonly field: string | undefined;
  constructor(kind: EnvelopeErrorKind, message: string, status: number, field?: string) {
    super(message);
    this.name = "EnvelopeError";
    this.kind = kind;
    this.status = status;
    this.field = field;
  }
}

function str(raw: Record<string, unknown>, key: string, max = 256): string {
  const value = raw[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new EnvelopeError("invalid_envelope", `${key} must be a non-empty string`, 400, key);
  }
  if (value.length > max) {
    throw new EnvelopeError("invalid_envelope", `${key} exceeds ${max} characters`, 422, key);
  }
  return value;
}

function optionalStr(raw: Record<string, unknown>, key: string, max = 256): string | null {
  const value = raw[key];
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new EnvelopeError("invalid_envelope", `${key} must be a string or null`, 400, key);
  }
  if (value.length > max) {
    throw new EnvelopeError("invalid_envelope", `${key} exceeds ${max} characters`, 422, key);
  }
  return value;
}

function uuid(raw: Record<string, unknown>, key: string): string {
  const value = str(raw, key);
  if (!UUID_PATTERN.test(value)) {
    throw new EnvelopeError("invalid_envelope", `${key} must be a UUID`, 400, key);
  }
  return value;
}

function scanForbidden(scope: Record<string, unknown>, where: string, depth = 0): void {
  if (depth > 4) return;
  for (const [key, value] of Object.entries(scope)) {
    if ((FORBIDDEN_PAYLOAD_FIELDS as readonly string[]).includes(key.toLowerCase())) {
      throw new EnvelopeError(
        "privacy_refusal",
        `"${key}" must not cross the Atlas boundary (in ${where}).`,
        422,
        key,
      );
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      scanForbidden(value as Record<string, unknown>, `${where}.${key}`, depth + 1);
    }
  }
}

export function parseIntegrationEnvelope(
  body: unknown,
  opts: { expectedSource: "atlas" | "homeflow"; allowedEventTypes: readonly string[] },
): IntegrationEnvelope {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new EnvelopeError("invalid_envelope", "A JSON object body is required", 400);
  }
  const raw = body as Record<string, unknown>;

  if (raw["contract"] !== INTEGRATION_ENVELOPE_CONTRACT) {
    throw new EnvelopeError(
      "unsupported_version",
      `contract must be "${INTEGRATION_ENVELOPE_CONTRACT}"`,
      422,
      "contract",
    );
  }

  const version = raw["event_version"];
  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new EnvelopeError("invalid_envelope", "event_version must be an integer", 400, "event_version");
  }
  if (!(SUPPORTED_ENVELOPE_VERSIONS as readonly number[]).includes(version)) {
    throw new EnvelopeError("unsupported_version", `event_version ${version} is not supported`, 422, "event_version");
  }

  const eventType = str(raw, "event_type", 128);
  if (!opts.allowedEventTypes.includes(eventType)) {
    throw new EnvelopeError("unsupported_event_type", `event_type "${eventType}" is not supported`, 422, "event_type");
  }

  const source = str(raw, "source", 16);
  const destination = str(raw, "destination", 16);
  if (source !== opts.expectedSource) {
    throw new EnvelopeError("invalid_envelope", `source must be "${opts.expectedSource}"`, 400, "source");
  }
  if (destination !== (opts.expectedSource === "homeflow" ? "atlas" : "homeflow")) {
    throw new EnvelopeError("invalid_envelope", "destination does not match this receiver", 400, "destination");
  }

  const occurredAt = str(raw, "occurred_at", 64);
  if (Number.isNaN(Date.parse(occurredAt))) {
    throw new EnvelopeError("invalid_envelope", "occurred_at must be an ISO-8601 timestamp", 400, "occurred_at");
  }

  const data = raw["data"];
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new EnvelopeError("invalid_envelope", "data must be an object", 400, "data");
  }
  scanForbidden(data as Record<string, unknown>, "data");

  const provenanceRaw = raw["provenance"];
  if (!provenanceRaw || typeof provenanceRaw !== "object" || Array.isArray(provenanceRaw)) {
    throw new EnvelopeError("invalid_envelope", "provenance must be an object", 400, "provenance");
  }
  const p = provenanceRaw as Record<string, unknown>;
  const provenance: EnvelopeProvenance = {
    origin: str(p, "origin", 128),
    transformations: Array.isArray(p["transformations"]) ? (p["transformations"] as unknown[]).map(String) : [],
    evidence_refs: Array.isArray(p["evidence_refs"]) ? (p["evidence_refs"] as unknown[]).map(String) : [],
    schema_version: str(p, "schema_version", 64),
  };

  const permissionContextRaw = raw["permission_context"];
  if (!Array.isArray(permissionContextRaw)) {
    throw new EnvelopeError(
      "invalid_envelope",
      "permission_context must be an array of grant labels",
      400,
      "permission_context",
    );
  }

  const causation = optionalStr(raw, "causation_id");
  if (causation !== null && !UUID_PATTERN.test(causation)) {
    // An unresolvable causal link is preserved as unknown, never invented.
    throw new EnvelopeError("invalid_envelope", "causation_id must be a UUID or null", 400, "causation_id");
  }

  return {
    contract: INTEGRATION_ENVELOPE_CONTRACT,
    event_id: uuid(raw, "event_id"),
    event_type: eventType,
    event_version: version,
    occurred_at: occurredAt,
    source: source as "atlas" | "homeflow",
    destination: destination as "atlas" | "homeflow",
    subject_type: str(raw, "subject_type", 64),
    subject_id: str(raw, "subject_id", 128),
    correlation_id: uuid(raw, "correlation_id"),
    causation_id: causation,
    idempotency_key: str(raw, "idempotency_key", 200),
    actor_ref: optionalStr(raw, "actor_ref"),
    tenant_ref: optionalStr(raw, "tenant_ref"),
    purpose: str(raw, "purpose", 128),
    permission_context: permissionContextRaw.map(String),
    provenance,
    data: data as Record<string, unknown>,
  };
}

/** Deterministic dedup key. Both identifiers must match to be a duplicate. */
export function inboundDedupKey(envelope: Pick<IntegrationEnvelope, "event_id" | "idempotency_key">): string {
  return `homeflow:${envelope.event_id}:${envelope.idempotency_key}`;
}

export function buildOutboundEnvelope(input: {
  eventType: OutboundEventType;
  subjectType: string;
  subjectId: string;
  correlationId: string;
  causationId: string | null;
  tenantRef?: string | null;
  purpose: string;
  permissionContext?: string[];
  data: Record<string, unknown>;
  eventId?: string;
  occurredAt?: string;
  transformations?: string[];
  evidenceRefs?: string[];
}): IntegrationEnvelope {
  const eventId = input.eventId ?? crypto.randomUUID();
  return {
    contract: INTEGRATION_ENVELOPE_CONTRACT,
    event_id: eventId,
    event_type: input.eventType,
    event_version: 1,
    occurred_at: input.occurredAt ?? new Date().toISOString(),
    source: "atlas",
    destination: "homeflow",
    subject_type: input.subjectType,
    subject_id: input.subjectId,
    correlation_id: input.correlationId,
    causation_id: input.causationId,
    idempotency_key: eventId,
    actor_ref: null,
    tenant_ref: input.tenantRef ?? null,
    purpose: input.purpose,
    permission_context: input.permissionContext ?? [],
    provenance: {
      origin: "atlas",
      transformations: input.transformations ?? [],
      evidence_refs: input.evidenceRefs ?? [],
      schema_version: INTEGRATION_ENVELOPE_CONTRACT,
    },
    data: input.data,
  };
}
