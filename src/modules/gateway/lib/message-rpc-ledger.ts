// Transport adapter only: Gateway already authenticates the client and
// authorizes propose:message. No endpoint grants, dispatch, or second ledger.
import { handleMessageRpc } from "./message-rpc";
import { buildEnvelopeVerifier, type SenderIdentity } from "./message-authority";
import { admitEnvelope, type MessageSpineStore } from "./message-ledger";

export async function submitMessageRpc(
  raw: string,
  nowMs: number,
  identity: Extract<SenderIdentity, { kind: "gateway-client" }>,
  store: MessageSpineStore,
) {
  return handleMessageRpc(raw, nowMs, async (rawEnvelope) => {
    const admission = await admitEnvelope(
      store,
      rawEnvelope,
      nowMs,
      buildEnvelopeVerifier({
        identity,
        authenticatedRaw: rawEnvelope,
        // External RPC is bounded to existing Swarm recipient scopes. The
        // separately authenticated companion chat remains its own surface.
        companionExists: () => false,
        now: new Date(nowMs),
      }),
    );
    return {
      contract: "atlas-message-envelope/v1",
      outcome: admission.decision.outcome,
      reason: admission.decision.outcome === "refused" ? admission.decision.reason : null,
      // The durable admission row is not an accepted/delivered/observed/acted receipt.
      spine_event_id: admission.spineEventId,
    };
  });
}

/** Bound the request before decoding/JSON parsing, never log incoming bytes. */
export async function readMessageRpcBody(request: Request): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("RPC body required");
  let size = 0;
  let text = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        throw new Error("RPC request too large");
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}
