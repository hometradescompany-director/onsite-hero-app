import type { MessageEnvelopeV1, MessageReceiptState } from "./index";

export type MessageReceiptV1 = Readonly<{
  contract: "atlas-message-receipt/v1";
  actorRef: string;
  envelopeId: string;
  recipientRef: string;
  state: MessageReceiptState;
  attesterRef: string;
  evidenceRef: string;
  atMs: number;
}>;

export type MessageReceiptProjection = Readonly<Partial<Record<MessageReceiptState, MessageReceiptV1>>>;

const states: readonly MessageReceiptState[] = ["accepted", "delivered", "observed", "acted"];

export function recordMessageReceipt(
  current: MessageReceiptProjection,
  envelope: MessageEnvelopeV1,
  receipt: MessageReceiptV1,
  verify: (receipt: MessageReceiptV1, envelope: MessageEnvelopeV1) => boolean,
):
  | { outcome: "recorded" | "duplicate"; projection: MessageReceiptProjection }
  | { outcome: "refused"; reason: "invalid" | "unverified" | "conflict" } {
  const candidate = Object.freeze({ ...receipt });
  if (candidate.contract !== "atlas-message-receipt/v1" ||
    !states.includes(candidate.state) ||
    candidate.envelopeId !== envelope.id || candidate.actorRef !== envelope.actorRef ||
    candidate.recipientRef !== envelope.recipientRef ||
    typeof candidate.attesterRef !== "string" || !candidate.attesterRef.trim() ||
    typeof candidate.evidenceRef !== "string" || !candidate.evidenceRef.trim() ||
    !Number.isSafeInteger(candidate.atMs) || candidate.atMs < envelope.issuedAtMs) {
    return { outcome: "refused", reason: "invalid" };
  }

  // The caller verifies both provenance and authority to attest this specific state.
  try {
    if (verify(candidate, envelope) !== true) return { outcome: "refused", reason: "unverified" };
  } catch {
    return { outcome: "refused", reason: "unverified" };
  }

  const prior = current[candidate.state];
  if (prior) {
    if (prior.actorRef === candidate.actorRef && prior.envelopeId === candidate.envelopeId &&
      prior.recipientRef === candidate.recipientRef && prior.attesterRef === candidate.attesterRef &&
      prior.evidenceRef === candidate.evidenceRef && prior.atMs === candidate.atMs) {
      return { outcome: "duplicate", projection: current };
    }
    return { outcome: "refused", reason: "conflict" };
  }

  return { outcome: "recorded", projection: Object.freeze({ ...current, [candidate.state]: candidate }) };
}
