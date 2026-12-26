import { expect, test } from "vitest";
import type { MessageEnvelopeV1 } from "../v1";
import { recordMessageReceipt, type MessageReceiptV1 } from "../v1/receipts";

const envelope: MessageEnvelopeV1 = {
  contract: "atlas-message-envelope/v1", id: "one", actorRef: "sender",
  recipientRef: "hub", purpose: "message", priority: "normal",
  issuedAtMs: 0, expiresAtMs: 100, contentRef: "content",
};
const delivery: MessageReceiptV1 = {
  contract: "atlas-message-receipt/v1", envelopeId: "one", actorRef: "sender",
  recipientRef: "hub", state: "delivered", attesterRef: "transport",
  evidenceRef: "delivery-evidence", atMs: 1,
};
const verify = () => true;

test("records only independently attested states, even when evidence arrives out of order", () => {
  const first = recordMessageReceipt({}, envelope, delivery, verify);
  expect(first).toEqual({ outcome: "recorded", projection: { delivered: delivery } });
  if (first.outcome !== "recorded") throw new Error("expected delivery");
  const acted = { ...delivery, state: "acted", attesterRef: "hub", evidenceRef: "action" } as const;
  expect(recordMessageReceipt(first.projection, envelope, acted, verify))
    .toEqual({ outcome: "recorded", projection: { delivered: delivery, acted } });
});

test("refuses mismatched subjects and unauthorized state attestations", () => {
  expect(recordMessageReceipt({}, envelope, { ...delivery, actorRef: "other" }, verify))
    .toEqual({ outcome: "refused", reason: "invalid" });
  expect(recordMessageReceipt({}, envelope, { ...delivery, state: "observed" },
    (receipt) => receipt.state === "delivered"))
    .toEqual({ outcome: "refused", reason: "unverified" });
  expect(recordMessageReceipt({}, envelope, delivery, () => { throw new Error("unavailable"); }))
    .toEqual({ outcome: "refused", reason: "unverified" });
});

test("preserves existing evidence across retries and conflicts", () => {
  const current = { delivered: delivery };
  expect(recordMessageReceipt(current, envelope, { ...delivery }, verify))
    .toEqual({ outcome: "duplicate", projection: current });
  expect(recordMessageReceipt(current, envelope, { ...delivery, evidenceRef: "different" }, verify))
    .toEqual({ outcome: "refused", reason: "conflict" });
});
