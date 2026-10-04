import { describe, expect, it } from "vitest";
import { buildWorkRequest, readSwarmIngressAck, readWorkResult, WORK_REQUESTED_EVENT, WORK_RESULT_EVENT } from "../v1";

const id = "2f1d0a3b-4c5e-4f60-8a91-0b2c3d4e5f60";

describe("atlas-swarm-handoff/v1", () => {
  it("builds a valid atlas-event/v1 work request", () => {
    const env = buildWorkRequest({ event_id: id, occurred_at: "2026-10-05T00:00:00.000Z", work_kind: "residence.prepare", subject_ref: "agent:abc12345" });
    expect(env.contract).toBe("atlas-event/v1");
    expect(env.name).toBe(WORK_REQUESTED_EVENT);
    expect(env.payload["handoff_contract"]).toBe("atlas-swarm-handoff/v1");
  });

  it("refuses PII in parameters", () => {
    expect(() => buildWorkRequest({ event_id: id, occurred_at: "2026-10-05T00:00:00.000Z", work_kind: "x", subject_ref: "agent:abc12345", parameters: { email: "a@b.test" } })).toThrow();
  });

  it("refuses a non-opaque subject", () => {
    expect(() => buildWorkRequest({ event_id: id, occurred_at: "2026-10-05T00:00:00.000Z", work_kind: "x", subject_ref: "Jane Smith" })).toThrow();
  });

  it("reads result evidence correlated by request id", () => {
    const ev = readWorkResult(WORK_RESULT_EVENT, "r1", "t", { correlation_event_id: id.toUpperCase(), outcome: "completed" });
    expect(ev?.correlation_event_id).toBe(id);
    expect(readWorkResult(WORK_RESULT_EVENT, "r1", "t", { correlation_event_id: id, outcome: "granted" })).toBeNull();
    expect(readWorkResult("other.event", "r1", "t", { correlation_event_id: id, outcome: "completed" })).toBeNull();
  });

  it("puts handoff_contract, work_kind and parameters at the top level (Swarm PR #416)", () => {
    const env = buildWorkRequest({ event_id: id, occurred_at: "2026-10-05T00:00:00.000Z", work_kind: "residence.prepare", subject_ref: "agent:abc12345" });
    expect(env.handoff_contract).toBe("atlas-swarm-handoff/v1");
    expect(env.work_kind).toBe("residence.prepare");
    expect(env.parameters).toEqual({});
    expect(env.source_sequence).toBeNull();
  });

  it("reads Swarm's 202 acknowledgement and checks correlation", () => {
    expect(readSwarmIngressAck(id, { ok: true, accepted: true, correlation_id: id, result: { x: 1 } })?.result_json).toBe("{\"x\":1}");
    expect(readSwarmIngressAck(id, { ok: true, accepted: true, correlation_id: id })?.correlation_matches).toBe(true);
    const refused = readSwarmIngressAck(id, { ok: true, accepted: false, correlation_id: id, refusal: { reason: "no" } });
    expect(refused?.refusal_reason).toBe("no");
    expect(readSwarmIngressAck(id, { ok: true, accepted: true, correlation_id: "other" })?.correlation_matches).toBe(false);
    expect(readSwarmIngressAck(id, { ok: false, error: "unauthenticated" })).toBeNull();
  });
});
