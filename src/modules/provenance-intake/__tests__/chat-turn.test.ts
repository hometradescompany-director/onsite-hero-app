import { describe, expect, it } from "vitest";
import {
  CHAT_TURN_CAPTURE_EVENT,
  CHAT_TURN_CAPTURE_KIND,
  chatTurnDedupKey,
  normalizeChatTurnCapture,
  type ChatTurnCaptureInput,
} from "../chat-turn";

const base = (): ChatTurnCaptureInput => ({
  source: {
    provider: "chatgpt",
    accountRef: "acct:primary",
    conversationRef: "conv:abc123",
    messageRef: "msg:001",
    previousMessageRef: null,
    identityStanding: "source_native",
  },
  role: "user",
  content: "exact source text",
  occurredAt: "2026-09-18T07:00:00+00:00",
  observedAt: "2026-09-18T07:00:01+00:00",
});

describe("live chat-turn provenance contract", () => {
  it("preserves source event time and observation time as different facts", () => {
    const turn = normalizeChatTurnCapture(base());
    expect(turn.occurredAt).toBe("2026-09-18T07:00:00.000Z");
    expect(turn.observedAt).toBe("2026-09-18T07:00:01.000Z");
    expect(turn.sourceTimeStanding).toBe("source_asserted");
  });

  it("does not invent source time when the adapter has none", () => {
    const turn = normalizeChatTurnCapture({ ...base(), occurredAt: null });
    expect(turn.occurredAt).toBeNull();
    expect(turn.sourceTimeStanding).toBe("capture_time_only");
  });

  it("preserves explicit predecessor absence", () => {
    const turn = normalizeChatTurnCapture(base());
    expect(turn.source.previousMessageRef).toBeNull();
  });

  it("accepts all four source roles without interpreting them", () => {
    for (const role of ["user", "assistant", "system", "tool"] as const) {
      expect(normalizeChatTurnCapture({ ...base(), role }).role).toBe(role);
    }
  });

  it("rejects non-opaque source identifiers rather than ingesting accidental PII-ish free text", () => {
    expect(() =>
      normalizeChatTurnCapture({
        ...base(),
        source: { ...base().source, accountRef: "Jarrod Cobb <x@example.com>" },
      }),
    ).toThrow();
  });

  it("deduplicates on source identity plus exact content hash", () => {
    const source = base().source;
    const a = chatTurnDedupKey(source, "a".repeat(64));
    const b = chatTurnDedupKey(source, "a".repeat(64));
    const c = chatTurnDedupKey(source, "b".repeat(64));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it("declares the custody and event contract constants", () => {
    expect(CHAT_TURN_CAPTURE_KIND).toBe("AtlasChatTurnCapture/v0");
    expect(CHAT_TURN_CAPTURE_EVENT).toBe("self_provenance.chat_turn_captured");
  });
});
