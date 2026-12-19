// Atlas provenance intake — live conversation-turn capture contract (pure).
//
// This is a custody boundary, not a conversation model and not an interpretation
// layer. A source adapter presents one completed turn at a time. Atlas preserves
// the raw bytes, identity/timing standing and predecessor relationship; it does
// not infer meaning from the turn at capture time.

export const CHAT_TURN_CAPTURE_KIND = "AtlasChatTurnCapture/v0" as const;
export const CHAT_TURN_CAPTURE_EVENT = "self_provenance.chat_turn_captured" as const;

export type ChatTurnRole = "user" | "assistant" | "system" | "tool";
export type ChatTurnSourceProvider = "chatgpt";
export type SourceIdentityStanding = "source_native" | "caller_minted";
export type SourceTimeStanding = "source_asserted" | "capture_time_only";

export interface ChatTurnSourceRef {
  provider: ChatTurnSourceProvider;
  /** Opaque account/workspace reference. Never an email/name. */
  accountRef: string;
  /** Opaque conversation reference. */
  conversationRef: string;
  /** Opaque source-message reference, or a caller-minted stable surrogate. */
  messageRef: string;
  /** Immediate predecessor when known. Absence is explicit, never inferred. */
  previousMessageRef: string | null;
  identityStanding: SourceIdentityStanding;
}

export interface ChatTurnCaptureInput {
  source: ChatTurnSourceRef;
  role: ChatTurnRole;
  /** Exact completed message text as presented by the source adapter. */
  content: string;
  /** Source event time if actually exposed by the source. */
  occurredAt: string | null;
  /** When the adapter observed/received the turn. */
  observedAt: string;
}

export interface NormalizedChatTurnCaptureInput extends ChatTurnCaptureInput {
  occurredAt: string | null;
  observedAt: string;
  sourceTimeStanding: SourceTimeStanding;
}

export interface ChatTurnCaptureReceipt {
  kind: typeof CHAT_TURN_CAPTURE_KIND;
  eventName: typeof CHAT_TURN_CAPTURE_EVENT;
  source: ChatTurnSourceRef;
  role: ChatTurnRole;
  occurredAt: string | null;
  observedAt: string;
  capturedAt: string;
  sourceTimeStanding: SourceTimeStanding;
  contentSha256: string;
  contentSizeBytes: number;
  custodyObjectPath: string;
  eventEmission: "recorded_or_duplicate" | "not_confirmed";
}

const OPAQUE_REF = /^[A-Za-z0-9._:-]{1,256}$/;
const MAX_CONTENT_BYTES = 5 * 1024 * 1024;

function requireOpaqueRef(value: string, field: string): void {
  if (!OPAQUE_REF.test(value)) {
    throw new Error(`${field} must be an opaque 1-256 character ref using letters, digits, dot, underscore, colon or dash`);
  }
}

function iso(value: string, field: string): string {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error(`${field} must be ISO-8601`);
  return new Date(ms).toISOString();
}

export function normalizeChatTurnCapture(input: ChatTurnCaptureInput): NormalizedChatTurnCaptureInput {
  if (!input || typeof input !== "object") throw new Error("capture input is required");
  if (!input.source || typeof input.source !== "object") throw new Error("source is required");
  if (input.source.provider !== "chatgpt") throw new Error("source.provider must be chatgpt");
  if (input.source.identityStanding !== "source_native" && input.source.identityStanding !== "caller_minted") {
    throw new Error("source.identityStanding must be source_native or caller_minted");
  }
  if (input.source.previousMessageRef === undefined) throw new Error("source.previousMessageRef must be a ref or null");
  requireOpaqueRef(input.source.accountRef, "source.accountRef");
  requireOpaqueRef(input.source.conversationRef, "source.conversationRef");
  requireOpaqueRef(input.source.messageRef, "source.messageRef");
  if (input.source.previousMessageRef !== null) {
    requireOpaqueRef(input.source.previousMessageRef, "source.previousMessageRef");
  }

  if (!["user", "assistant", "system", "tool"].includes(input.role)) {
    throw new Error("role must be user, assistant, system or tool");
  }
  if (typeof input.content !== "string") throw new Error("content must be a string");

  const bytes = new TextEncoder().encode(input.content);
  if (bytes.byteLength === 0) throw new Error("content must not be empty");
  if (bytes.byteLength > MAX_CONTENT_BYTES) {
    throw new Error(`content exceeds ${MAX_CONTENT_BYTES} byte live-turn limit`);
  }

  const observedAt = iso(input.observedAt, "observedAt");
  const occurredAt = input.occurredAt === null ? null : iso(input.occurredAt, "occurredAt");

  // Rebuilt field by field: nothing the caller adds beyond the contract is
  // carried into the custody record.
  return {
    source: {
      provider: input.source.provider,
      accountRef: input.source.accountRef,
      conversationRef: input.source.conversationRef,
      messageRef: input.source.messageRef,
      previousMessageRef: input.source.previousMessageRef,
      identityStanding: input.source.identityStanding,
    },
    role: input.role,
    content: input.content,
    occurredAt,
    observedAt,
    sourceTimeStanding: occurredAt ? "source_asserted" : "capture_time_only",
  };
}

export function chatTurnDedupKey(
  source: ChatTurnSourceRef,
  contentSha256: string,
): string {
  return [
    "self_provenance.chat_turn",
    source.provider,
    source.accountRef,
    source.conversationRef,
    source.messageRef,
    contentSha256,
  ].join(":");
}
