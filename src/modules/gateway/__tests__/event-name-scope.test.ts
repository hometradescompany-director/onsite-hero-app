import { describe, expect, it } from "vitest";
import { eventNameAllowed } from "../lib/capability";
import type { GatewayCapabilityRow } from "../types";

const cap = (scope: Record<string, unknown>): GatewayCapabilityRow => ({
  id: "c", client_id: "x", verb: "observe", subject_kind: "event", scope: scope as never,
  granted_by: null, expires_at: null, revoked_at: null, created_at: "",
});

describe("observe:event name narrowing", () => {
  it("leaves unscoped grants unchanged", () => {
    expect(eventNameAllowed(cap({}), "homeflow.property.observed")).toBe(true);
  });
  it("permits only listed names", () => {
    const c = cap({ event_names: ["swarm.work.result"] });
    expect(eventNameAllowed(c, "swarm.work.result")).toBe(true);
    expect(eventNameAllowed(c, "swarm.work.results")).toBe(false);
    expect(eventNameAllowed(c, "atlas.work.requested")).toBe(false);
  });
  it("fails closed on malformed scope", () => {
    expect(eventNameAllowed(cap({ event_names: "swarm.work.result" }), "swarm.work.result")).toBe(false);
  });
});
