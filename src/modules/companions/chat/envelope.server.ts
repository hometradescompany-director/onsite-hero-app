// Companion messaging through `atlas-message-envelope/v1`. SERVER ONLY.
//
// A person's turn to a companion is wrapped in the canonical envelope, admitted
// through the Gateway message ledger, and the companion surface then attests
// only what it can show evidence for:
//   accepted  — the surface took the message into the caller's conversation
//   delivered — the message is stored in that conversation
//   observed  — a companion reply to it is stored
// The companion surface never attests `acted`: companions hold no authority to act.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MessageEnvelopeV1, MessageReceiptState } from "@/contracts/message-envelope/v1";
import type { MessageReceiptV1 } from "@/contracts/message-envelope/v1/receipts";
import {
  COMPANION_SURFACE_ATTESTER_REF,
  atlasUserRef,
  buildEnvelopeVerifier,
  buildReceiptVerifier,
  companionRef,
} from "@/modules/gateway/lib/message-authority";
import { admitEnvelope, recordReceipt, type MessageSpineStore } from "@/modules/gateway/lib/message-ledger";

const ENVELOPE_TTL_MS = 120_000;

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface CompanionEnvelopeInput {
  readonly store: MessageSpineStore;
  readonly userId: string;
  readonly personaSlug: string;
  readonly threadId: string;
  readonly clientMessageId: string;
  readonly nowMs: number;
  readonly attemptId: string;
}

export type CompanionAdmission =
  | { readonly admitted: true; readonly envelope: MessageEnvelopeV1; readonly clientMessageId: string }
  | { readonly admitted: false; readonly reason: string };

/**
 * Build, verify and durably admit one envelope for one user turn. The content
 * reference is a digest of where the message lives, never of what it says.
 */
export async function admitCompanionMessage(input: CompanionEnvelopeInput): Promise<CompanionAdmission> {
  const contentDigest = await sha256Hex(`${input.threadId}|${input.clientMessageId}`);
  const envelope: MessageEnvelopeV1 = {
    contract: "atlas-message-envelope/v1",
    id: `chat:${input.attemptId}`,
    actorRef: atlasUserRef(input.userId),
    recipientRef: companionRef(input.personaSlug),
    purpose: "message",
    priority: "normal",
    issuedAtMs: input.nowMs,
    expiresAtMs: input.nowMs + ENVELOPE_TTL_MS,
    contentRef: `persona-message:${contentDigest.slice(0, 48)}`,
  };
  const raw = JSON.stringify(envelope);
  const verify = buildEnvelopeVerifier({
    identity: { kind: "atlas-user", userId: input.userId, isOperator: false },
    authenticatedRaw: raw,
    // The chat route resolves the companion before calling; this is that fact.
    companionExists: (slug) => slug === input.personaSlug,
  });
  const result = await admitEnvelope(input.store, raw, input.nowMs, verify);
  if (result.decision.outcome !== "eligible" || !result.envelope) {
    const reason = result.decision.outcome === "refused" ? result.decision.reason : result.decision.outcome;
    return { admitted: false, reason };
  }
  return { admitted: true, envelope: result.envelope, clientMessageId: input.clientMessageId };
}

async function attest(
  store: MessageSpineStore,
  envelope: MessageEnvelopeV1,
  state: MessageReceiptState,
  evidenceRef: string,
  atMs: number,
): Promise<void> {
  const receipt: MessageReceiptV1 = {
    contract: "atlas-message-receipt/v1",
    actorRef: envelope.actorRef,
    envelopeId: envelope.id,
    recipientRef: envelope.recipientRef,
    state,
    attesterRef: COMPANION_SURFACE_ATTESTER_REF,
    evidenceRef,
    atMs: Math.max(atMs, envelope.issuedAtMs),
  };
  await recordReceipt(store, receipt, buildReceiptVerifier({ kind: "companion-surface" }));
}

/** The surface accepted the message into the caller's own conversation. */
export async function attestCompanionAccepted(
  store: MessageSpineStore,
  envelope: MessageEnvelopeV1,
  threadId: string,
  nowMs: number,
): Promise<void> {
  await attest(store, envelope, "accepted", `persona-thread:${threadId}`, nowMs);
}

/**
 * After the turn: look up what is actually stored, and attest each state only
 * from its own stored row. A missing row leaves that receipt absent.
 */
export async function attestCompanionOutcome(input: {
  store: MessageSpineStore;
  supabase: SupabaseClient<any>;
  userId: string;
  threadId: string;
  envelope: MessageEnvelopeV1;
  clientMessageId: string;
  nowMs: number;
}): Promise<void> {
  const { data, error } = await input.supabase
    .from("persona_messages")
    .select("id, role, client_message_id, created_at")
    .eq("thread_id", input.threadId)
    .eq("user_id", input.userId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .gte("created_at", new Date(input.envelope.issuedAtMs - 60_000).toISOString())
    .limit(50);
  if (error || !data) return;
  const rows = data as { id: string; role: string; client_message_id: string | null }[];
  const index = rows.findIndex((row) => row.role === "user" && row.client_message_id === input.clientMessageId);
  const userRow = index >= 0 ? rows[index] : undefined;
  if (!userRow) return;
  await attest(input.store, input.envelope, "delivered", `persona-message:${userRow.id}`, input.nowMs);
  const reply = rows.slice(index + 1).find((row) => row.role === "assistant");
  if (!reply) return;
  await attest(input.store, input.envelope, "observed", `persona-message:${reply.id}`, input.nowMs);
}
