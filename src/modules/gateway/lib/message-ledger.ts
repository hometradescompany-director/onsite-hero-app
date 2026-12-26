// Durable admission and receipt persistence for `atlas-message-envelope/v1`
// on the existing event spine. Pure over a small store interface, so the same
// logic runs against the live spine, a local PostgreSQL and a test double.
//
// Replay protection does not live in this process. It is the spine's unique
// de-duplication key: the first writer of a key wins inside the database and
// every later writer, in any process and after any restart, loses.
//
// Differences from the contract's bounded in-memory admission, all stricter:
//   - an admitted (actor, id) pair is refused for good, not only until expiry;
//   - liveness coalescing reads then writes, so two simultaneous liveness
//     envelopes can both be admitted. It suppresses floods; it is not a lock;
//   - the process-local "clock moved backwards" refusal is not reproduced,
//     because the server supplies its own clock on every call.
import {
  createEnvelopeAdmission,
  parseEnvelope,
  type EnvelopeDecision,
  type MessageEnvelopeV1,
  type MessageReceiptState,
} from "@/contracts/message-envelope/v1";
import {
  recordMessageReceipt,
  type MessageReceiptProjection,
  type MessageReceiptV1,
} from "@/contracts/message-envelope/v1/receipts";

export const ENVELOPE_ADMITTED_EVENT = "message.envelope.admitted" as const;
export const RECEIPT_EVENT_PREFIX = "message.receipt." as const;
export const MESSAGE_RECEIPT_STATES: readonly MessageReceiptState[] = [
  "accepted",
  "delivered",
  "observed",
  "acted",
];
export const MESSAGE_SPINE_EVENT_NAMES: readonly string[] = [
  ENVELOPE_ADMITTED_EVENT,
  ...MESSAGE_RECEIPT_STATES.map((state) => `${RECEIPT_EVENT_PREFIX}${state}`),
];
export const MESSAGE_CELL_KIND = "message_recipient" as const;

/** The contract's own bounds, mirrored for the durable checks. */
const MAX_TTL_MS = 300_000;
const MAX_UNEXPIRED_PER_RECIPIENT = 1024;

export interface MessageSpineRow {
  readonly id: string;
  readonly name: string;
  readonly cellId: string;
  readonly occurredAt: string;
  readonly dedupKey: string;
  readonly payload: Record<string, unknown>;
}

export interface MessageSpineInsert {
  readonly name: string;
  readonly cellId: string;
  readonly occurredAt: string;
  readonly dedupKey: string;
  readonly payload: Record<string, unknown>;
}

export interface MessageSpineStore {
  /**
   * Insert one row. A unique-key collision returns `{ inserted: false }`;
   * every other failure throws, so an unknown outcome is never read as a win.
   */
  insertOnce(row: MessageSpineInsert): Promise<{ inserted: true; row: MessageSpineRow } | { inserted: false }>;
  findByDedupKey(dedupKey: string): Promise<MessageSpineRow | null>;
  /** Admitted envelopes for one recipient issued at or after `sinceIso`. */
  listAdmittedSince(recipientRef: string, sinceIso: string, limit: number): Promise<MessageSpineRow[]>;
}

// `|` cannot appear in a contract token, so these keys cannot collide.
export function envelopeDedupKey(actorRef: string, envelopeId: string): string {
  return `message.envelope:${actorRef}|${envelopeId}`;
}
export function receiptDedupKey(actorRef: string, envelopeId: string, state: MessageReceiptState): string {
  return `message.receipt:${actorRef}|${envelopeId}|${state}`;
}

function storedEnvelope(row: MessageSpineRow): { raw: string; envelope: MessageEnvelopeV1 } | null {
  const raw = row.payload["raw"];
  const envelope = row.payload["envelope"];
  if (typeof raw !== "string" || !envelope || typeof envelope !== "object") return null;
  return { raw, envelope: envelope as MessageEnvelopeV1 };
}

function storedReceipt(row: MessageSpineRow): MessageReceiptV1 | null {
  const receipt = row.payload["receipt"];
  if (!receipt || typeof receipt !== "object") return null;
  return receipt as MessageReceiptV1;
}

export type DurableAdmission =
  | { readonly decision: EnvelopeDecision; readonly envelope: MessageEnvelopeV1; readonly spineEventId: string | null }
  | { readonly decision: Extract<EnvelopeDecision, { outcome: "refused" }>; readonly envelope: null; readonly spineEventId: null };

function priorDecision(prior: MessageSpineRow, raw: string, envelope: MessageEnvelopeV1): DurableAdmission {
  const stored = storedEnvelope(prior);
  if (stored && stored.raw === raw) {
    return { decision: { outcome: "duplicate" }, envelope, spineEventId: prior.id };
  }
  return { decision: { outcome: "refused", reason: "replay" }, envelope, spineEventId: null };
}

/**
 * Admit one serialised envelope. Parsing, bounds and verification are the
 * canonical contract's; only the memory of what was admitted is the spine's.
 */
export async function admitEnvelope(
  store: MessageSpineStore,
  raw: string,
  nowMs: number,
  verify: (raw: string, envelope: MessageEnvelopeV1) => boolean,
): Promise<DurableAdmission> {
  const decision = createEnvelopeAdmission()(raw, nowMs, verify);
  if (decision.outcome === "refused") return { decision, envelope: null, spineEventId: null };
  const parsed = parseEnvelope(raw, nowMs);
  if ("reason" in parsed) {
    return { decision: { outcome: "refused", reason: parsed.reason }, envelope: null, spineEventId: null };
  }
  const envelope = parsed.envelope;
  const dedupKey = envelopeDedupKey(envelope.actorRef, envelope.id);

  const prior = await store.findByDedupKey(dedupKey);
  if (prior) return priorDecision(prior, raw, envelope);

  const recent = await store.listAdmittedSince(
    envelope.recipientRef,
    new Date(Math.max(nowMs - MAX_TTL_MS, 0)).toISOString(),
    MAX_UNEXPIRED_PER_RECIPIENT + 1,
  );
  const unexpired = recent
    .map(storedEnvelope)
    .filter((item): item is { raw: string; envelope: MessageEnvelopeV1 } => !!item && item.envelope.expiresAtMs > nowMs);
  if (
    envelope.purpose === "liveness" &&
    unexpired.some((item) => item.envelope.purpose === "liveness" && item.envelope.actorRef === envelope.actorRef)
  ) {
    return { decision: { outcome: "coalesced" }, envelope, spineEventId: null };
  }
  if (unexpired.length >= MAX_UNEXPIRED_PER_RECIPIENT) {
    return { decision: { outcome: "refused", reason: "backpressure" }, envelope, spineEventId: null };
  }

  const written = await store.insertOnce({
    name: ENVELOPE_ADMITTED_EVENT,
    cellId: envelope.recipientRef,
    occurredAt: new Date(envelope.issuedAtMs).toISOString(),
    dedupKey,
    payload: { contract: envelope.contract, raw, envelope: { ...envelope } },
  });
  if (written.inserted) return { decision: { outcome: "eligible" }, envelope, spineEventId: written.row.id };

  // Another writer won the key between the read and the insert.
  const winner = await store.findByDedupKey(dedupKey);
  if (!winner) throw new Error("Message admission outcome is unknown");
  return priorDecision(winner, raw, envelope);
}

export type DurableReceiptResult =
  | { readonly outcome: "recorded" | "duplicate"; readonly receipt: MessageReceiptV1 }
  | { readonly outcome: "refused"; readonly reason: "invalid" | "unverified" | "conflict" };

/**
 * Record one independently attested receipt for an admitted envelope. A
 * receipt for an envelope the spine never admitted is refused as invalid.
 * Each state is its own row under its own key; no state is derived from another.
 */
export async function recordReceipt(
  store: MessageSpineStore,
  receipt: MessageReceiptV1,
  verify: (receipt: MessageReceiptV1, envelope: MessageEnvelopeV1) => boolean,
): Promise<DurableReceiptResult> {
  if (!receipt || typeof receipt !== "object" || !MESSAGE_RECEIPT_STATES.includes(receipt.state) ||
    typeof receipt.actorRef !== "string" || typeof receipt.envelopeId !== "string") {
    return { outcome: "refused", reason: "invalid" };
  }
  const admitted = await store.findByDedupKey(envelopeDedupKey(receipt.actorRef, receipt.envelopeId));
  const stored = admitted ? storedEnvelope(admitted) : null;
  if (!admitted || !stored) return { outcome: "refused", reason: "invalid" };

  const dedupKey = receiptDedupKey(receipt.actorRef, receipt.envelopeId, receipt.state);
  const evaluate = async (): Promise<ReturnType<typeof recordMessageReceipt>> => {
    const priorRow = await store.findByDedupKey(dedupKey);
    const prior = priorRow ? storedReceipt(priorRow) : null;
    if (priorRow && !prior) return { outcome: "refused", reason: "conflict" };
    const current: MessageReceiptProjection = prior ? { [receipt.state]: prior } : {};
    return recordMessageReceipt(current, stored.envelope, receipt, verify);
  };

  const first = await evaluate();
  if (first.outcome === "refused") return first;
  if (first.outcome === "duplicate") return { outcome: "duplicate", receipt: { ...receipt } };

  const written = await store.insertOnce({
    name: `${RECEIPT_EVENT_PREFIX}${receipt.state}`,
    cellId: stored.envelope.recipientRef,
    occurredAt: new Date(receipt.atMs).toISOString(),
    dedupKey,
    payload: { contract: receipt.contract, receipt: { ...receipt }, envelope_event_id: admitted.id },
  });
  if (written.inserted) return { outcome: "recorded", receipt: { ...receipt } };

  const second = await evaluate();
  if (second.outcome === "refused") return second;
  if (second.outcome === "duplicate") return { outcome: "duplicate", receipt: { ...receipt } };
  throw new Error("Message receipt outcome is unknown");
}

export interface MessageReceiptView {
  readonly envelopeEventId: string;
  readonly envelope: MessageEnvelopeV1;
  readonly receipts: Readonly<Record<MessageReceiptState, MessageReceiptV1 | null>>;
}

/**
 * Read-side projection for the Steward screen. A state is present only when
 * its own receipt row exists and names this exact envelope; a later state
 * never fills in an earlier one.
 */
export function projectMessageReceipts(rows: readonly MessageSpineRow[]): MessageReceiptView[] {
  const views = new Map<string, { envelopeEventId: string; envelope: MessageEnvelopeV1; receipts: Record<MessageReceiptState, MessageReceiptV1 | null> }>();
  for (const row of rows) {
    if (row.name !== ENVELOPE_ADMITTED_EVENT) continue;
    const stored = storedEnvelope(row);
    if (!stored) continue;
    views.set(envelopeDedupKey(stored.envelope.actorRef, stored.envelope.id), {
      envelopeEventId: row.id,
      envelope: stored.envelope,
      receipts: { accepted: null, delivered: null, observed: null, acted: null },
    });
  }
  for (const row of rows) {
    if (!row.name.startsWith(RECEIPT_EVENT_PREFIX)) continue;
    const receipt = storedReceipt(row);
    if (!receipt || !MESSAGE_RECEIPT_STATES.includes(receipt.state)) continue;
    if (row.name !== `${RECEIPT_EVENT_PREFIX}${receipt.state}`) continue;
    const view = views.get(envelopeDedupKey(receipt.actorRef, receipt.envelopeId));
    if (!view || view.envelope.recipientRef !== receipt.recipientRef) continue;
    if (row.dedupKey !== receiptDedupKey(receipt.actorRef, receipt.envelopeId, receipt.state)) continue;
    view.receipts[receipt.state] = receipt;
  }
  return [...views.values()].sort((a, b) => b.envelope.issuedAtMs - a.envelope.issuedAtMs);
}
