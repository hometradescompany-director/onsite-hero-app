export interface MessageEnvelopeV1 {
  readonly contract: "atlas-message-envelope/v1";
  readonly id: string;
  readonly actorRef: string;
  readonly recipientRef: string;
  readonly purpose: "message" | "liveness";
  readonly priority: "normal" | "urgent";
  readonly issuedAtMs: number;
  readonly expiresAtMs: number;
  readonly contentRef: string;
}

export type MessageReceiptState = "accepted" | "delivered" | "observed" | "acted";
export type EnvelopeRefusal = "invalid" | "oversize" | "expired" | "unverified" | "replay" | "backpressure";
export type EnvelopeDecision =
  | { readonly outcome: "eligible" | "duplicate" | "coalesced" }
  | { readonly outcome: "refused"; readonly reason: EnvelopeRefusal };

const maxTtlMs = 300_000;
const maxBytes = 4096;
const maxEntries = 1024;
const token = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;

function validToken(value: unknown): value is string {
  return typeof value === "string" && token.test(value);
}

export function parseEnvelope(raw: string, nowMs: number):
  | { readonly envelope: MessageEnvelopeV1 }
  | { readonly reason: EnvelopeRefusal } {
  if (raw.length > maxBytes || new TextEncoder().encode(raw).byteLength > maxBytes) {
    return { reason: "oversize" };
  }
  let value: Partial<MessageEnvelopeV1> | null;
  try {
    value = JSON.parse(raw);
  } catch {
    return { reason: "invalid" };
  }
  if (!value || typeof value !== "object" || Array.isArray(value) ||
    Object.keys(value).length !== 9 ||
    value.contract !== "atlas-message-envelope/v1" ||
    !validToken(value.id) || !validToken(value.actorRef) ||
    !validToken(value.recipientRef) || !validToken(value.contentRef) ||
    (value.purpose !== "message" && value.purpose !== "liveness") ||
    (value.priority !== "normal" && value.priority !== "urgent") ||
    typeof value.issuedAtMs !== "number" || typeof value.expiresAtMs !== "number" ||
    !Number.isSafeInteger(nowMs) || !Number.isSafeInteger(value.issuedAtMs) ||
    !Number.isSafeInteger(value.expiresAtMs) || value.issuedAtMs < 0 ||
    value.issuedAtMs > nowMs || value.expiresAtMs <= value.issuedAtMs ||
    value.expiresAtMs - value.issuedAtMs > maxTtlMs) {
    return { reason: "invalid" };
  }
  if (value.expiresAtMs <= nowMs) return { reason: "expired" };
  return { envelope: value as MessageEnvelopeV1 };
}

/** Offline admission only. The owner supplies trusted verification of exact bytes and scoped capability. */
export function createEnvelopeAdmission() {
  const ids = new Map<string, { raw: string; expiresAtMs: number; livenessKey?: string }>();
  const liveness = new Set<string>();
  let lastNowMs = 0;

  return (raw: string, nowMs: number, verify: (raw: string, envelope: MessageEnvelopeV1) => boolean): EnvelopeDecision => {
    const parsed = parseEnvelope(raw, nowMs);
    if ("reason" in parsed) return { outcome: "refused", reason: parsed.reason };
    if (nowMs < lastNowMs) return { outcome: "refused", reason: "invalid" };
    const envelope = parsed.envelope;
    if (verify(raw, envelope) !== true) return { outcome: "refused", reason: "unverified" };
    lastNowMs = nowMs;
    for (const [key, item] of ids) {
      if (item.expiresAtMs > nowMs) continue;
      ids.delete(key);
      if (item.livenessKey !== undefined) liveness.delete(item.livenessKey);
    }
    const key = JSON.stringify([envelope.actorRef, envelope.id]);
    const prior = ids.get(key);
    if (prior) return prior.raw === raw
      ? { outcome: "duplicate" }
      : { outcome: "refused", reason: "replay" };
    const livenessKey = envelope.purpose === "liveness"
      ? JSON.stringify([envelope.actorRef, envelope.recipientRef])
      : undefined;
    if (livenessKey !== undefined && liveness.has(livenessKey)) return { outcome: "coalesced" };
    if (ids.size >= maxEntries) return { outcome: "refused", reason: "backpressure" };
    ids.set(key, { raw, expiresAtMs: envelope.expiresAtMs, livenessKey });
    if (livenessKey !== undefined) liveness.add(livenessKey);
    return { outcome: "eligible" };
  };
}
