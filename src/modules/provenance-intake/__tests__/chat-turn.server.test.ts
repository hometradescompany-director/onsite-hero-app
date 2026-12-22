import { beforeEach, describe, expect, it, vi } from "vitest";
import { captureChatTurn } from "../chat-turn.server";
import type { ChatTurnCaptureInput, ChatTurnCaptureReceipt } from "../chat-turn";
const mocks = vi.hoisted(() => ({
  lookup: vi.fn(),
  emit: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("@/witness/protocol/hash", () => ({ digestBytes: async () => "a".repeat(64) }));
vi.mock("@/modules/cloud/providers/google/storage.server", () => ({ uploadObject: mocks.upload }));
vi.mock("@/modules/steward/lib/admin-emit", () => ({ adminEmitEvents: mocks.emit }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: mocks.lookup }) }) }) }),
  },
}));
const turn: ChatTurnCaptureInput = {
  source: {
    provider: "chatgpt",
    accountRef: "synthetic",
    conversationRef: "c1",
    messageRef: "m1",
    previousMessageRef: null,
    identityStanding: "source_native",
  },
  role: "user",
  content: "test",
  occurredAt: null,
  observedAt: "2026-12-22T00:00:00.000Z",
};
const prior: ChatTurnCaptureReceipt = {
  kind: "AtlasChatTurnCapture/v0",
  eventName: "self_provenance.chat_turn_captured",
  source: turn.source,
  role: turn.role,
  occurredAt: null,
  observedAt: turn.observedAt,
  capturedAt: turn.observedAt,
  sourceTimeStanding: "capture_time_only",
  contentSha256: "a".repeat(64),
  contentSizeBytes: 4,
  custodyObjectPath: "synthetic/object",
  eventEmission: "not_confirmed",
};
const missing = { data: null, error: null };
const found = { data: { payload: { capture_receipt: prior } }, error: null };
describe("chat-turn receipt confirmation", () => {
  beforeEach(() => {
    mocks.lookup.mockReset();
    mocks.emit.mockReset();
    mocks.upload.mockReset();
    mocks.upload.mockResolvedValue({ objectPath: "synthetic/object" });
  });
  it("confirms a prior persisted event without uploading again", async () => {
    mocks.lookup.mockResolvedValue(found);
    expect((await captureChatTurn(turn)).eventEmission).toBe("recorded_or_duplicate");
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it("confirms a newly inserted event", async () => {
    mocks.lookup.mockResolvedValue(missing);
    mocks.emit.mockResolvedValue(1);
    expect((await captureChatTurn(turn)).eventEmission).toBe("recorded_or_duplicate");
  });
  it("distinguishes a duplicate from a failed best-effort write", async () => {
    mocks.lookup.mockResolvedValueOnce(missing).mockResolvedValueOnce(found);
    mocks.emit.mockResolvedValue(0);
    expect((await captureChatTurn(turn)).eventEmission).toBe("recorded_or_duplicate");
    expect(mocks.lookup).toHaveBeenCalledTimes(2);
  });
  it("does not confirm a failed write without a persisted event", async () => {
    mocks.lookup.mockResolvedValue(missing);
    mocks.emit.mockResolvedValue(0);
    expect((await captureChatTurn(turn)).eventEmission).toBe("not_confirmed");
  });
});
