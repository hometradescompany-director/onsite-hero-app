/**
 * Conformance: HomeFlow's vendored boundary shapes against current Atlas v1.
 *
 * These tests are the pre-condition for any remote sync. They pin the current
 * Atlas request/response shapes and review states for the two endpoints
 * HomeFlow uses, and prove the consumer-side compatibility path reconciles
 * drift without relaxing an Atlas rule.
 */
import { describe, expect, it } from "vitest";

import {
  ATLAS_KNOWLEDGE_CONTRACT,
  EXPOSED_REVIEW_STATES,
  KnowledgeContractError,
  SUPPORTED_CONTRACTS,
  parseKnowledgeRequest,
  type KnowledgeResponse,
} from "@/contracts/atlas-knowledge/v1";
import {
  EVENT_INGEST_CONTRACT,
  EventContractError,
  SUPPORTED_EVENT_CONTRACTS,
  eventDedupKey,
  parseEventIngest,
} from "@/modules/gateway/lib/event-ingest";
import {
  HOMEFLOW_BOUNDARY_VERSION,
  adaptEventIngest,
  adaptKnowledgeRequest,
  checkKnowledgeResponse,
} from "@/contracts/homeflow-boundary/v1";

const UUID = "6f3f2b0e-1a4c-4f7a-8f2f-2b1c9a0d4e55";
const SUBJECT = "hf_subject_01hxyz";

describe("atlas-knowledge/v1 — pinned request shape", () => {
  it("serves exactly one contract token", () => {
    expect(SUPPORTED_CONTRACTS).toEqual(["atlas-knowledge/v1"]);
    expect(ATLAS_KNOWLEDGE_CONTRACT).toBe("atlas-knowledge/v1");
  });

  it("exposes only approved and labelled review states", () => {
    expect(EXPOSED_REVIEW_STATES).toEqual(["approved", "labelled"]);
  });

  it("accepts the current request shape and defaults the review floor", () => {
    const parsed = parseKnowledgeRequest({
      contract: ATLAS_KNOWLEDGE_CONTRACT,
      domain: "feng_shui",
      query: { spatial_entity: "front_door", orientation: "north" },
      subject_ref: SUBJECT,
    });
    expect(parsed.min_review_state).toBe("approved");
    expect(parsed.limit).toBe(50);
    expect(parsed.query.orientation).toBe("north");
  });

  it("refuses an unsupported contract token with 409", () => {
    try {
      parseKnowledgeRequest({
        contract: "atlas-knowledge/v2",
        domain: "feng_shui",
        query: { spatial_entity: "front_door" },
      });
      throw new Error("expected refusal");
    } catch (error) {
      expect(error).toBeInstanceOf(KnowledgeContractError);
      expect((error as KnowledgeContractError).status).toBe(409);
    }
  });

  it("refuses identifying fields with 422 rather than stripping them", () => {
    try {
      parseKnowledgeRequest({
        contract: ATLAS_KNOWLEDGE_CONTRACT,
        domain: "feng_shui",
        query: { spatial_entity: "front_door", latitude: -27.47 },
      });
      throw new Error("expected refusal");
    } catch (error) {
      expect((error as KnowledgeContractError).status).toBe(422);
    }
  });

  it("refuses a non-opaque subject_ref", () => {
    expect(() =>
      parseKnowledgeRequest({
        contract: ATLAS_KNOWLEDGE_CONTRACT,
        domain: "feng_shui",
        query: { spatial_entity: "front_door" },
        subject_ref: "12 Example St, Brisbane",
      }),
    ).toThrow(/opaque/);
  });
});

describe("atlas-event/v1 — pinned request shape", () => {
  it("serves exactly one contract token", () => {
    expect(SUPPORTED_EVENT_CONTRACTS).toEqual(["atlas-event/v1"]);
  });

  it("accepts a consumer-owned identity and clock", () => {
    const parsed = parseEventIngest({
      contract: EVENT_INGEST_CONTRACT,
      event_id: UUID,
      name: "homeflow.property.observed",
      occurred_at: "2026-08-28T01:02:03.000Z",
      subject_ref: SUBJECT,
      payload: { kind: "walkthrough" },
    });
    expect(parsed.occurred_at).toBe("2026-08-28T01:02:03.000Z");
    expect(parsed.source_sequence).toBeNull();
    expect(eventDedupKey("homeflow", UUID)).toBe(`gateway.event:homeflow:${UUID}`);
  });

  it("requires a stable UUID as the idempotency key", () => {
    expect(() =>
      parseEventIngest({
        contract: EVENT_INGEST_CONTRACT,
        event_id: "42",
        name: "homeflow.property.observed",
        occurred_at: "2026-08-28T01:02:03.000Z",
      }),
    ).toThrow(EventContractError);
  });

  it("refuses identifying fields hidden inside the payload", () => {
    try {
      parseEventIngest({
        contract: EVENT_INGEST_CONTRACT,
        event_id: UUID,
        name: "homeflow.property.observed",
        occurred_at: "2026-08-28T01:02:03.000Z",
        payload: { address: "12 Example St" },
      });
      throw new Error("expected refusal");
    } catch (error) {
      expect(error).toBeInstanceOf(EventContractError);
      expect((error as EventContractError).status).toBe(422);
      expect((error as EventContractError).privacy).toBe(true);
    }
  });
});

describe("homeflow-boundary/v1 — consumer compatibility path", () => {
  it("reconciles the historical flat knowledge shape and reports the drift", () => {
    const adapted = adaptKnowledgeRequest({
      domain: "feng_shui",
      entity: "front_door",
      facing: "north",
      min_state: "labelled",
      schools: ["san_he"],
      ref: SUBJECT,
    });
    expect(adapted.boundary).toBe(HOMEFLOW_BOUNDARY_VERSION);
    expect(adapted.request.contract).toBe(ATLAS_KNOWLEDGE_CONTRACT);
    expect(adapted.request.query.spatial_entity).toBe("front_door");
    expect(adapted.request.query.orientation).toBe("north");
    expect(adapted.request.min_review_state).toBe("labelled");
    expect(adapted.request.traditions).toEqual(["san_he"]);
    expect(adapted.request.subject_ref).toBe(SUBJECT);
    expect(adapted.drift.length).toBeGreaterThan(0);
  });

  it("passes a current-shape request through with no drift", () => {
    const adapted = adaptKnowledgeRequest({
      contract: ATLAS_KNOWLEDGE_CONTRACT,
      domain: "feng_shui",
      query: { spatial_entity: "front_door" },
    });
    expect(adapted.drift).toEqual([]);
  });

  it("reconciles the historical event shape", () => {
    const adapted = adaptEventIngest({
      id: UUID,
      event_name: "homeflow.property.observed",
      timestamp: "2026-08-28T01:02:03.000Z",
      seq: 7,
      data: { kind: "walkthrough" },
      ref: SUBJECT,
    });
    expect(adapted.request.contract).toBe(EVENT_INGEST_CONTRACT);
    expect(adapted.request.event_id).toBe(UUID);
    expect(adapted.request.name).toBe("homeflow.property.observed");
    expect(adapted.request.source_sequence).toBe(7);
    expect(adapted.request.payload).toEqual({ kind: "walkthrough" });
    expect(adapted.request.subject_ref).toBe(SUBJECT);
  });

  it("never launders a privacy refusal", () => {
    expect(() =>
      adaptEventIngest({
        id: UUID,
        event_name: "homeflow.property.observed",
        timestamp: "2026-08-28T01:02:03.000Z",
        data: { latitude: -27.47 },
      }),
    ).toThrow(EventContractError);
  });

  it("flags an unexposed review state or an aggregate score in a response", () => {
    const response = {
      contract: ATLAS_KNOWLEDGE_CONTRACT,
      domain: "feng_shui",
      knowledge_version: 1,
      generated_at: "2026-08-28T01:02:03.000Z",
      items: [{ id: "c1", review_state: "draft", score: 0.8 }],
      unavailable: [],
      notes: "",
    } as unknown as KnowledgeResponse;
    const check = checkKnowledgeResponse(response);
    expect(check.ok).toBe(false);
    expect(check.violations.join(" ")).toContain("draft");
    expect(check.violations.join(" ")).toContain("aggregate score");
  });

  it("accepts a stated absence", () => {
    const response: KnowledgeResponse = {
      contract: ATLAS_KNOWLEDGE_CONTRACT,
      domain: "feng_shui",
      knowledge_version: 1,
      generated_at: "2026-08-28T01:02:03.000Z",
      items: [],
      unavailable: [{ reason: "no_reviewed_knowledge", detail: "No reviewed claims yet." }],
      notes: "",
    };
    expect(checkKnowledgeResponse(response).ok).toBe(true);
  });
});
