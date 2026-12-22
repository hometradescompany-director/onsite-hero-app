// Atlas provenance intake — live conversation-turn custody. SERVER ONLY.
//
// One completed turn in -> one immutable raw text object + one attributable Atlas
// event. No interpretation, summarisation or doctrine promotion happens here.
// The source adapter is responsible for calling this function once per source turn.

import { digestBytes } from "@/witness/protocol/hash";
import { uploadObject } from "@/modules/cloud/providers/google/storage.server";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import type { JsonValue } from "@/modules/steward/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  CHAT_TURN_CAPTURE_KIND,
  CHAT_TURN_CAPTURE_EVENT,
  chatTurnDedupKey,
  normalizeChatTurnCapture,
  type ChatTurnCaptureInput,
  type ChatTurnCaptureReceipt,
} from "./chat-turn";

function safeFilename(messageRef: string, sha256: string): string {
  const stem = messageRef.replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 80) || "turn";
  return `${stem}__${sha256.slice(0, 24)}.txt`;
}

async function existingCapture(dedupKey: string): Promise<ChatTurnCaptureReceipt | null> {
  const { data, error } = await supabaseAdmin
    .from("system_events")
    .select("payload")
    .eq("dedup_key", dedupKey)
    .eq("name", CHAT_TURN_CAPTURE_EVENT)
    .maybeSingle();

  if (error) throw new Error(error.message);
  const receipt = data?.payload && typeof data.payload === "object"
    ? (data.payload as Record<string, unknown>)["capture_receipt"]
    : null;
  // A matching persisted event is itself confirmation, even when the embedded
  // receipt was assembled before insertion and says not_confirmed.
  return receipt && typeof receipt === "object"
    ? { ...(receipt as ChatTurnCaptureReceipt), eventEmission: "recorded_or_duplicate" }
    : null;
}

export async function captureChatTurn(
  input: ChatTurnCaptureInput,
  now: () => Date = () => new Date(),
): Promise<ChatTurnCaptureReceipt> {
  const turn = normalizeChatTurnCapture(input);
  const bytes = new TextEncoder().encode(turn.content);
  const contentSha256 = await digestBytes(bytes);
  const dedupKey = chatTurnDedupKey(turn.source, contentSha256);

  const prior = await existingCapture(dedupKey);
  if (prior) return prior;

  const capturedAt = now().toISOString();
  const anchor = new Date(turn.observedAt);
  const uploaded = await uploadObject(
    {
      zone: "raw",
      filename: safeFilename(turn.source.messageRef, contentSha256),
      contentType: "text/plain",
      sizeBytes: bytes.byteLength,
      metadata: {
        missionId: `chat-${turn.source.conversationRef}`,
        sha256: contentSha256,
      },
    },
    bytes,
    anchor,
  );

  const receipt: ChatTurnCaptureReceipt = {
    kind: CHAT_TURN_CAPTURE_KIND,
    eventName: CHAT_TURN_CAPTURE_EVENT,
    source: turn.source,
    role: turn.role,
    occurredAt: turn.occurredAt,
    observedAt: turn.observedAt,
    capturedAt,
    sourceTimeStanding: turn.sourceTimeStanding,
    contentSha256,
    contentSizeBytes: bytes.byteLength,
    custodyObjectPath: uploaded.objectPath,
    eventEmission: "not_confirmed",
  };
  const captureReceiptPayload: JsonValue = {
    ...receipt,
    source: { ...receipt.source },
  };

  const inserted = await adminEmitEvents({
    name: CHAT_TURN_CAPTURE_EVENT,
    pillar: "steward",
    occurredAt: turn.occurredAt ?? turn.observedAt,
    dedupKey,
    payload: {
      capture_receipt: captureReceiptPayload,
      predecessor: turn.source.previousMessageRef,
      interpretation: null,
      source_provider: turn.source.provider,
    },
  });

  if (inserted > 0) {
    return { ...receipt, eventEmission: "recorded_or_duplicate" };
  }
  // Zero may mean duplicate OR database failure. Only a persisted matching
  // event can confirm the former; retain not_confirmed for the latter.
  return (await existingCapture(dedupKey)) ?? receipt;
}
