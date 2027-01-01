import { describe, expect, it } from "vitest";
import { submitMessageRpc, readMessageRpcBody } from "../lib/message-rpc-ledger";
import type { GatewayCapabilityRow } from "../types";
import type { MessageSpineRow, MessageSpineStore } from "../lib/message-ledger";
import type { MessageEnvelopeV1 } from "@/contracts/message-envelope/v1";

const now = 1_800_000_000_000;
const recipient = "gateway-client:swarm-home-hub";
const grant: GatewayCapabilityRow = {
  id: "cap",
  client_id: "client",
  verb: "propose",
  subject_kind: "message",
  scope: { recipients: [recipient], purposes: ["message"] },
  granted_by: null,
  expires_at: null,
  revoked_at: null,
  created_at: "2026-01-01T00:00:00Z",
};
const identity = { kind: "gateway-client" as const, slug: "synthetic", capabilities: [grant] };
const envelope: MessageEnvelopeV1 = {
  contract: "atlas-message-envelope/v1",
  id: "synthetic-rpc",
  actorRef: "gateway-client:synthetic",
  recipientRef: recipient,
  purpose: "message",
  priority: "normal",
  issuedAtMs: now - 1,
  expiresAtMs: now + 1000,
  contentRef: "artifact:synthetic",
};
const rpc = (raw: string) =>
  JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "atlas.message.submit",
    params: { envelope: raw },
  });

function store(rows: MessageSpineRow[] = []): MessageSpineStore & { rows: MessageSpineRow[] } {
  return {
    rows,
    async insertOnce(row) {
      if (rows.some((r) => r.dedupKey === row.dedupKey)) return { inserted: false };
      const saved = { ...row, id: "spine-" + (rows.length + 1) };
      rows.push(saved);
      return { inserted: true, row: saved };
    },
    async findByDedupKey(key) {
      return rows.find((r) => r.dedupKey === key) ?? null;
    },
    async listAdmittedSince(ref, from, limit) {
      return rows.filter((r) => r.cellId === ref && r.occurredAt >= from).slice(0, limit);
    },
  };
}
describe("authenticated RPC to canonical ledger (synthetic)", () => {
  it("persists exact envelope bytes once and returns the same admission row after restart", async () => {
    const state = store();
    const raw = JSON.stringify(envelope, null, 2);
    const expected = {
      contract: "atlas-message-envelope/v1",
      outcome: "eligible",
      reason: null,
      spine_event_id: "spine-1",
    };
    expect(await submitMessageRpc(rpc(raw), now, identity, state)).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: expected,
    });
    expect(state.rows[0]?.payload.raw).toBe(raw);
    const restarted = store(JSON.parse(JSON.stringify(state.rows)));
    expect(await submitMessageRpc(rpc(raw), now + 1, identity, restarted)).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: { ...expected, outcome: "duplicate" },
    });
    expect(restarted.rows).toHaveLength(1);
    expect(
      await submitMessageRpc(
        rpc(JSON.stringify({ ...envelope, contentRef: "artifact:changed" })),
        now + 1,
        identity,
        restarted,
      ),
    ).toMatchObject({
      result: { outcome: "refused", reason: "replay", spine_event_id: null },
    });
    expect(restarted.rows).toHaveLength(1);
  });
  it("refuses mismatched actor, missing scope and companion recipient without writes", async () => {
    const state = store();
    const data = rpc(JSON.stringify(envelope));
    const cases = [
      submitMessageRpc(data, now, { ...identity, slug: "other" }, state),
      submitMessageRpc(data, now, { ...identity, capabilities: [] }, state),
      submitMessageRpc(
        rpc(JSON.stringify({ ...envelope, recipientRef: "companion:athena" })),
        now,
        identity,
        state,
      ),
    ];
    for (const result of await Promise.all(cases)) {
      expect(result).toMatchObject({
        result: { outcome: "refused", reason: "unverified", spine_event_id: null },
      });
    }
    expect(state.rows).toHaveLength(0);
  });
  it("does not report an admission receipt when durable storage fails", async () => {
    const state = store();
    state.insertOnce = async () => {
      throw new Error("offline");
    };
    expect(
      await submitMessageRpc(rpc(JSON.stringify(envelope)), now, identity, state),
    ).toMatchObject({ error: { code: -32000 } });
    expect(state.rows).toHaveLength(0);
  });
  it("bounds UTF-8 request bodies before parsing", async () => {
    const raw = rpc(JSON.stringify(envelope));
    expect(
      await readMessageRpcBody(new Request("https://atlas.invalid", { method: "POST", body: raw })),
    ).toBe(raw);
    await expect(
      readMessageRpcBody(
        new Request("https://atlas.invalid", { method: "POST", body: "x".repeat(8193) }),
      ),
    ).rejects.toThrow("too large");
  });
});
