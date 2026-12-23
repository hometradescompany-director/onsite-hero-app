import { expect, test } from "vitest";
import { createEnvelopeAdmission, parseEnvelope } from "../v1";

const raw = (overrides: Record<string, unknown> = {}) => JSON.stringify({
  contract: "atlas-message-envelope/v1", id: "one", actorRef: "actor",
  recipientRef: "recipient", purpose: "liveness", priority: "normal",
  issuedAtMs: 0, expiresAtMs: 100, contentRef: "ping", ...overrides,
});

test("rejects malformed, oversize, expired, and unverified input", () => {
  expect(parseEnvelope("{", 1)).toEqual({ reason: "invalid" });
  expect(parseEnvelope("x".repeat(4097), 1)).toEqual({ reason: "oversize" });
  expect(parseEnvelope(raw(), 100)).toEqual({ reason: "expired" });
  expect(createEnvelopeAdmission()(raw({ actorRef: "forged" }), 1, () => false))
    .toEqual({ outcome: "refused", reason: "unverified" });
});

test("distinguishes exact retries, conflicting ids, and liveness floods", () => {
  const admit = createEnvelopeAdmission();
  const verify = () => true;
  expect(admit(raw(), 1, verify)).toEqual({ outcome: "eligible" });
  expect(admit(raw(), 1, verify)).toEqual({ outcome: "duplicate" });
  expect(admit(raw({ contentRef: "changed" }), 1, verify))
    .toEqual({ outcome: "refused", reason: "replay" });
  const coalescedCount = Array.from({ length: 10_000 }, (_, i) =>
    admit(raw({ id: `ping-${i}` }), 1, verify).outcome,
  ).filter((outcome) => outcome === "coalesced").length;
  expect(coalescedCount).toBe(10_000);
});

test("bounds admission and releases expired entries", () => {
  const admit = createEnvelopeAdmission();
  const verify = () => true;
  for (let i = 0; i < 1024; i++) {
    expect(admit(raw({ id: `message-${i}`, purpose: "message" }), 1, verify).outcome)
      .toBe("eligible");
  }
  expect(admit(raw({ id: "overflow" }), 1, verify))
    .toEqual({ outcome: "refused", reason: "backpressure" });
  expect(admit(raw({ issuedAtMs: 100, expiresAtMs: 200 }), 100, verify))
    .toEqual({ outcome: "eligible" });
});
