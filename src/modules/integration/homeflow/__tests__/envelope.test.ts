import { describe, expect, it } from "vitest";
import {
  EnvelopeError,
  INBOUND_EVENT_TYPES,
  INTEGRATION_ENVELOPE_CONTRACT,
  buildOutboundEnvelope,
  inboundDedupKey,
  parseIntegrationEnvelope,
} from "../envelope";

function valid(overrides: Record<string, unknown> = {}) {
  return {
    contract: INTEGRATION_ENVELOPE_CONTRACT,
    event_id: "22222222-2222-4222-8222-222222222222",
    event_type: "homeflow.submission.created",
    event_version: 1,
    occurred_at: "2026-08-28T12:00:00.000Z",
    source: "homeflow",
    destination: "atlas",
    subject_type: "submission",
    subject_id: "sub_123",
    correlation_id: "33333333-3333-4333-8333-333333333333",
    causation_id: null,
    idempotency_key: "hf-sub-123-v1",
    actor_ref: "hf_actor_7",
    tenant_ref: "hf_workspace_2",
    purpose: "homeflow.project_continuity",
    permission_context: ["observe:submission"],
    provenance: { origin: "homeflow", transformations: [], evidence_refs: [], schema_version: "homeflow/v1" },
    data: { submission_ref: "sub_123" },
    ...overrides,
  };
}

const opts = { expectedSource: "homeflow" as const, allowedEventTypes: INBOUND_EVENT_TYPES };

describe("integration envelope", () => {
  it("parses a valid inbound envelope", () => {
    const parsed = parseIntegrationEnvelope(valid(), opts);
    expect(parsed.event_type).toBe("homeflow.submission.created");
    expect(parsed.causation_id).toBeNull();
  });

  it("rejects malformed bodies", () => {
    expect(() => parseIntegrationEnvelope("nope", opts)).toThrow(EnvelopeError);
    expect(() => parseIntegrationEnvelope(valid({ subject_id: "" }), opts)).toThrow(/subject_id/);
    expect(() => parseIntegrationEnvelope(valid({ event_id: "not-a-uuid" }), opts)).toThrow(/UUID/);
  });

  it("rejects unsupported versions and contracts", () => {
    expect(() => parseIntegrationEnvelope(valid({ event_version: 9 }), opts)).toThrow(/not supported/);
    expect(() => parseIntegrationEnvelope(valid({ contract: "other/v1" }), opts)).toThrow(/contract/);
  });

  it("rejects unsupported event types", () => {
    try {
      parseIntegrationEnvelope(valid({ event_type: "homeflow.unknown.thing" }), opts);
      throw new Error("expected refusal");
    } catch (err) {
      expect((err as EnvelopeError).kind).toBe("unsupported_event_type");
      expect((err as EnvelopeError).status).toBe(422);
    }
  });

  it("rejects a wrong direction", () => {
    expect(() => parseIntegrationEnvelope(valid({ source: "atlas" }), opts)).toThrow(/source/);
    expect(() => parseIntegrationEnvelope(valid({ destination: "homeflow" }), opts)).toThrow(/destination/);
  });

  it("refuses secrets and personal data in the payload, at depth", () => {
    expect(() => parseIntegrationEnvelope(valid({ data: { api_key: "x" } }), opts)).toThrow(/must not cross/);
    expect(() => parseIntegrationEnvelope(valid({ data: { nested: { email: "a@b.c" } } }), opts)).toThrow(/must not cross/);
  });

  it("preserves an unknown causal link as null rather than inventing one", () => {
    const parsed = parseIntegrationEnvelope(valid({ causation_id: undefined }), opts);
    expect(parsed.causation_id).toBeNull();
    expect(() => parseIntegrationEnvelope(valid({ causation_id: "guessed" }), opts)).toThrow(/causation_id/);
  });

  it("keys deduplication on both event_id and idempotency_key", () => {
    const a = inboundDedupKey({ event_id: "e", idempotency_key: "k" });
    expect(a).toBe("homeflow:e:k");
    expect(a).not.toBe(inboundDedupKey({ event_id: "e", idempotency_key: "k2" }));
  });

  it("builds an outbound envelope addressed to homeflow with provenance", () => {
    const out = buildOutboundEnvelope({
      eventType: "atlas.event.accepted",
      subjectType: "submission",
      subjectId: "sub_123",
      correlationId: "33333333-3333-4333-8333-333333333333",
      causationId: "22222222-2222-4222-8222-222222222222",
      purpose: "homeflow.project_continuity",
      data: { state: "accepted" },
    });
    expect(out.source).toBe("atlas");
    expect(out.destination).toBe("homeflow");
    expect(out.provenance.origin).toBe("atlas");
    expect(out.idempotency_key).toBe(out.event_id);
  });
});
