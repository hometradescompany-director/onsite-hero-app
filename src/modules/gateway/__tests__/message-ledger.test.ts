// Deterministic synthetic scenarios for `atlas-message-envelope/v1` on a
// durable store: Swarm Home Hub first, Hero's companion second. No network,
// no model, no clock other than the numbers written here.
import { describe, expect, it } from "vitest";
import type { MessageEnvelopeV1, MessageReceiptState } from "@/contracts/message-envelope/v1";
import type { MessageReceiptV1 } from "@/contracts/message-envelope/v1/receipts";
import type { GatewayCapabilityRow } from "../types";
import {
  COMPANION_SURFACE_ATTESTER_REF,
  SWARM_HOME_HUB_RECIPIENT_REF,
  atlasUserRef,
  buildEnvelopeVerifier,
  buildReceiptVerifier,
  companionRef,
  resolveMessageRecipient,
  type SenderIdentity,
} from "../lib/message-authority";
import {
  admitEnvelope,
  projectMessageReceipts,
  recordReceipt,
  type MessageSpineInsert,
  type MessageSpineRow,
  type MessageSpineStore,
} from "../lib/message-ledger";

const OPERATOR = "11111111-1111-4111-8111-111111111111";
const PERSON = "22222222-2222-4222-8222-222222222222";
const T0 = 1_800_000_000_000;

/** Durable state is the rows; a "restart" builds a new store over a serialised copy. */
function makeStore(rows: MessageSpineRow[] = []): MessageSpineStore & { rows: MessageSpineRow[] } {
  return {
    rows,
    async insertOnce(row: MessageSpineInsert) {
      if (rows.some((existing) => existing.dedupKey === row.dedupKey)) return { inserted: false as const };
      const stored: MessageSpineRow = { id: `event-${rows.length + 1}`, ...row };
      rows.push(stored);
      return { inserted: true as const, row: stored };
    },
    async findByDedupKey(key: string) {
      return rows.find((row) => row.dedupKey === key) ?? null;
    },
    async listAdmittedSince(recipientRef: string, sinceIso: string, limit: number) {
      return rows
        .filter((row) => row.name === "message.envelope.admitted" && row.cellId === recipientRef && row.occurredAt >= sinceIso)
        .slice(0, limit);
    },
  };
}
const restart = (store: { rows: MessageSpineRow[] }) => makeStore(JSON.parse(JSON.stringify(store.rows)) as MessageSpineRow[]);

function envelope(overrides: Partial<MessageEnvelopeV1> = {}): MessageEnvelopeV1 {
  return {
    contract: "atlas-message-envelope/v1", id: "synthetic-1", actorRef: atlasUserRef(OPERATOR),
    recipientRef: SWARM_HOME_HUB_RECIPIENT_REF, purpose: "message", priority: "normal",
    issuedAtMs: T0, expiresAtMs: T0 + 60_000, contentRef: "synthetic:content-1", ...overrides,
  };
}
const operator: SenderIdentity = { kind: "atlas-user", userId: OPERATOR, isOperator: true };
const person: SenderIdentity = { kind: "atlas-user", userId: PERSON, isOperator: false };
const verifierFor = (identity: SenderIdentity, raw: string) =>
  buildEnvelopeVerifier({ identity, authenticatedRaw: raw, companionExists: (slug) => slug === "athena" });
const admit = (store: MessageSpineStore, e: MessageEnvelopeV1, nowMs = T0 + 1, identity: SenderIdentity = operator) => {
  const raw = JSON.stringify(e);
  return admitEnvelope(store, raw, nowMs, verifierFor(identity, raw));
};

function capability(verb: GatewayCapabilityRow["verb"], subject: string, scope: GatewayCapabilityRow["scope"]): GatewayCapabilityRow {
  return { id: "cap", client_id: "client", verb, subject_kind: subject, scope, granted_by: null, expires_at: null, revoked_at: null, created_at: "2026-01-01T00:00:00Z" };
}
const swarmAttester = (states: MessageReceiptState[]) =>
  buildReceiptVerifier({ kind: "gateway-client", slug: "swarm-home-hub", capabilities: [capability("observe", "message_receipt", { states })] }, new Date(T0));
function receipt(e: MessageEnvelopeV1, state: MessageReceiptState, overrides: Partial<MessageReceiptV1> = {}): MessageReceiptV1 {
  return {
    contract: "atlas-message-receipt/v1", actorRef: e.actorRef, envelopeId: e.id, recipientRef: e.recipientRef,
    state, attesterRef: e.recipientRef, evidenceRef: `synthetic:${state}`, atMs: e.issuedAtMs + 10, ...overrides,
  };
}

describe("Swarm Home Hub receiving boundary (synthetic)", () => {
  it("admits once, and rejects duplicates and replays after a restart", async () => {
    const store = makeStore();
    const first = await admit(store, envelope());
    expect(first.decision).toEqual({ outcome: "eligible" });

    const afterRestart = restart(store);
    expect((await admit(afterRestart, envelope())).decision).toEqual({ outcome: "duplicate" });
    expect((await admit(afterRestart, envelope({ contentRef: "synthetic:changed" }))).decision)
      .toEqual({ outcome: "refused", reason: "replay" });
    expect(afterRestart.rows).toHaveLength(1);
  });

  it("lets exactly one of two simultaneous identical deliveries win", async () => {
    const store = makeStore();
    const outcomes = (await Promise.all([admit(store, envelope()), admit(store, envelope())]))
      .map((result) => result.decision.outcome).sort();
    expect(outcomes).toEqual(["duplicate", "eligible"]);
    expect(store.rows).toHaveLength(1);
  });

  it("refuses expired envelopes and writes nothing", async () => {
    const store = makeStore();
    expect((await admit(store, envelope(), T0 + 60_000)).decision).toEqual({ outcome: "refused", reason: "expired" });
    expect(store.rows).toHaveLength(0);
  });

  it("refuses recipients with no receiving authority, including every external channel", async () => {
    const store = makeStore();
    for (const recipientRef of ["sms:61400000000", "email:someone", "gateway-client:homeflow", "gateway-client:unknown", "companion:Not_A_Slug"]) {
      expect(resolveMessageRecipient(recipientRef)).toBeNull();
      expect((await admit(store, envelope({ recipientRef }))).decision).toEqual({ outcome: "refused", reason: "unverified" });
    }
    expect(store.rows).toHaveLength(0);
  });

  it("refuses a sender without authority, a borrowed identity and altered bytes", async () => {
    const store = makeStore();
    // Not an operator.
    expect((await admit(store, envelope({ actorRef: atlasUserRef(PERSON) }), T0 + 1, person)).decision)
      .toEqual({ outcome: "refused", reason: "unverified" });
    // Names someone else as the actor.
    expect((await admit(store, envelope(), T0 + 1, person)).decision).toEqual({ outcome: "refused", reason: "unverified" });
    // Bytes differ from what the server authenticated.
    const raw = JSON.stringify(envelope());
    expect((await admitEnvelope(store, raw, T0 + 1, verifierFor(operator, JSON.stringify(envelope({ priority: "urgent" }))))).decision)
      .toEqual({ outcome: "refused", reason: "unverified" });
    expect(store.rows).toHaveLength(0);
  });

  it("requires a Gateway grant scoped to the exact recipient and purpose", async () => {
    const store = makeStore();
    const actorRef = "gateway-client:homeflow";
    const send = (capabilities: GatewayCapabilityRow[], e: MessageEnvelopeV1) =>
      admit(store, e, T0 + 1, { kind: "gateway-client", slug: "homeflow", capabilities });
    const scoped = capability("propose", "message", { recipients: [SWARM_HOME_HUB_RECIPIENT_REF], purposes: ["message"] });
    expect((await send([], envelope({ actorRef }))).decision.outcome).toBe("refused");
    expect((await send([capability("propose", "message", {})], envelope({ actorRef }))).decision.outcome).toBe("refused");
    expect((await send([capability("propose", "*", { recipients: [SWARM_HOME_HUB_RECIPIENT_REF], purposes: ["message"] })], envelope({ actorRef }))).decision.outcome).toBe("refused");
    expect((await send([scoped], envelope({ actorRef, purpose: "liveness" }))).decision.outcome).toBe("refused");
    expect((await send([scoped], envelope({ actorRef }))).decision).toEqual({ outcome: "eligible" });
  });

  it("coalesces a second unexpired liveness envelope without admitting it", async () => {
    const store = makeStore();
    expect((await admit(store, envelope({ id: "ping-1", purpose: "liveness" }))).decision).toEqual({ outcome: "eligible" });
    expect((await admit(store, envelope({ id: "ping-2", purpose: "liveness" }))).decision).toEqual({ outcome: "coalesced" });
    expect(store.rows).toHaveLength(1);
  });

  it("records each receipt only on its own attestation and never infers another", async () => {
    const store = makeStore();
    const e = envelope();
    await admit(store, e);
    // Acted arrives first and alone.
    expect((await recordReceipt(store, receipt(e, "acted"), swarmAttester(["acted"]))).outcome).toBe("recorded");
    let [view] = projectMessageReceipts(store.rows);
    expect(view?.receipts).toEqual({ accepted: null, delivered: null, observed: null, acted: receipt(e, "acted") });

    // A grant for one state does not cover another.
    expect(await recordReceipt(store, receipt(e, "delivered"), swarmAttester(["acted"])))
      .toEqual({ outcome: "refused", reason: "unverified" });
    expect((await recordReceipt(store, receipt(e, "delivered"), swarmAttester(["delivered"]))).outcome).toBe("recorded");

    const afterRestart = restart(store);
    [view] = projectMessageReceipts(afterRestart.rows);
    expect(view?.receipts.accepted).toBeNull();
    expect(view?.receipts.observed).toBeNull();
    expect(view?.receipts.delivered?.evidenceRef).toBe("synthetic:delivered");
    expect((await recordReceipt(afterRestart, receipt(e, "delivered"), swarmAttester(["delivered"]))).outcome).toBe("duplicate");
    expect(await recordReceipt(afterRestart, receipt(e, "delivered", { evidenceRef: "synthetic:other" }), swarmAttester(["delivered"])))
      .toEqual({ outcome: "refused", reason: "conflict" });
  });

  it("refuses receipts from anyone but the envelope's own recipient, and for unknown envelopes", async () => {
    const store = makeStore();
    const e = envelope();
    await admit(store, e);
    const homeflow = buildReceiptVerifier({ kind: "gateway-client", slug: "homeflow", capabilities: [capability("observe", "message_receipt", { states: ["delivered"] })] });
    expect(await recordReceipt(store, receipt(e, "delivered", { attesterRef: "gateway-client:homeflow" }), homeflow))
      .toEqual({ outcome: "refused", reason: "unverified" });
    expect(await recordReceipt(store, receipt(e, "delivered"), buildReceiptVerifier({ kind: "companion-surface" })))
      .toEqual({ outcome: "refused", reason: "unverified" });
    expect(await recordReceipt(store, receipt(envelope({ id: "never-admitted" }), "delivered"), swarmAttester(["delivered"])))
      .toEqual({ outcome: "refused", reason: "invalid" });
    expect(store.rows).toHaveLength(1);
  });
});

describe("Hero companion through the same contract", () => {
  const toCompanion = () => envelope({ id: "chat:synthetic", actorRef: atlasUserRef(PERSON), recipientRef: companionRef("athena") });
  const surface = buildReceiptVerifier({ kind: "companion-surface" });
  const fromSurface = (e: MessageEnvelopeV1, state: MessageReceiptState) =>
    receipt(e, state, { attesterRef: COMPANION_SURFACE_ATTESTER_REF });

  it("admits a person's own message to a companion that exists, and nothing else", async () => {
    const store = makeStore();
    expect((await admit(store, toCompanion(), T0 + 1, person)).decision).toEqual({ outcome: "eligible" });
    expect((await admit(store, { ...toCompanion(), id: "chat:ghost", recipientRef: companionRef("nobody") }, T0 + 1, person)).decision)
      .toEqual({ outcome: "refused", reason: "unverified" });
    expect((await admit(store, { ...toCompanion(), id: "chat:ping", purpose: "liveness" }, T0 + 1, person)).decision)
      .toEqual({ outcome: "refused", reason: "unverified" });
  });

  it("lets the companion surface attest accepted, delivered and observed, never acted", async () => {
    const store = makeStore();
    const e = toCompanion();
    await admit(store, e, T0 + 1, person);
    for (const state of ["accepted", "delivered", "observed"] as const) {
      expect((await recordReceipt(store, fromSurface(e, state), surface)).outcome).toBe("recorded");
    }
    expect(await recordReceipt(store, fromSurface(e, "acted"), surface)).toEqual({ outcome: "refused", reason: "unverified" });
    const [view] = projectMessageReceipts(restart(store).rows);
    expect(view?.receipts.acted).toBeNull();
    expect(view?.receipts.observed?.attesterRef).toBe(COMPANION_SURFACE_ATTESTER_REF);
  });
});
