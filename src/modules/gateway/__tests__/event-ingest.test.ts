import { describe, expect, it } from "vitest";

import {
  EVENT_INGEST_CONTRACT, EventContractError, eventDedupKey, parseEventIngest,
} from "../lib/event-ingest";

const base = {
  contract: EVENT_INGEST_CONTRACT,
  event_id: "2f1d0a3b-4c5e-4f60-8a91-0b2c3d4e5f60",
  name: "homeflow.property.observed",
  occurred_at: "2026-08-07T04:15:00.000Z",
};

describe("consumer event ingestion boundary", () => {
  it("accepts a minimal event", () => {
    const parsed = parseEventIngest(base);
    expect(parsed.event_id).toBe(base.event_id);
    expect(parsed.subject_ref).toBeNull();
    expect(parsed.source_sequence).toBeNull();
    expect(parsed.payload).toEqual({});
  });

  it("requires a stable consumer UUID as the idempotency identifier", () => {
    expect(() => parseEventIngest({ ...base, event_id: "42" })).toThrow(/stable UUID/);
    expect(() => parseEventIngest({ ...base, event_id: undefined })).toThrow(EventContractError);
  });

  it("derives a client-scoped dedup key that survives replay", () => {
    const a = eventDedupKey("homeflow", base.event_id);
    const b = eventDedupKey("homeflow", base.event_id.toUpperCase());
    expect(a).toBe(b);
    expect(eventDedupKey("other", base.event_id)).not.toBe(a);
  });

  it("keeps the consumer's own occurrence time", () => {
    expect(parseEventIngest(base).occurred_at).toBe("2026-08-07T04:15:00.000Z");
    expect(() => parseEventIngest({ ...base, occurred_at: "yesterday" })).toThrow(/ISO-8601/);
  });

  it("accepts a source_sequence only when it is a non-negative integer", () => {
    expect(parseEventIngest({ ...base, source_sequence: 12 }).source_sequence).toBe(12);
    expect(() => parseEventIngest({ ...base, source_sequence: -1 })).toThrow(EventContractError);
    expect(() => parseEventIngest({ ...base, source_sequence: 1.5 })).toThrow(EventContractError);
  });

  it("refuses an unnamespaced event name", () => {
    expect(() => parseEventIngest({ ...base, name: "observed" })).toThrow(EventContractError);
  });

  it.each([
    ["address", { address: "12 Example St" }],
    ["coordinates", { coordinates: [1, 2] }],
    ["email", { email: "a@example.com" }],
  ])("refuses %s at the top level", (field, extra) => {
    const err = (() => {
      try { parseEventIngest({ ...base, ...extra }); } catch (e) { return e as EventContractError; }
      return null;
    })();
    expect(err?.privacy).toBe(true);
    expect(err?.status).toBe(422);
    expect(err?.field).toBe(field);
  });

  it("refuses PII hidden inside the payload", () => {
    expect(() => parseEventIngest({ ...base, payload: { photo_url: "https://x/y.jpg" } }))
      .toThrow(/must not cross the Atlas boundary/);
  });

  it("refuses a subject_ref that is not opaque", () => {
    expect(() => parseEventIngest({ ...base, subject_ref: "owner@example.com" }))
      .toThrow(/opaque pseudonymous token/);
    expect(parseEventIngest({ ...base, subject_ref: "hf:9f2c4d7a10b3" }).subject_ref)
      .toBe("hf:9f2c4d7a10b3");
  });

  it("only accepts an Atlas entity identity in UUID form", () => {
    expect(() => parseEventIngest({ ...base, atlas_entity_id: "hf:1234" })).toThrow(EventContractError);
  });
});
