import { test } from "vitest";
import assert from "node:assert/strict";
import { handleMessageRpc } from "../lib/message-rpc";

const envelope = JSON.stringify(
  {
    contract: "atlas-message-envelope/v1",
    id: "synthetic-1",
    actorRef: "synthetic:actor",
    recipientRef: "swarm",
    purpose: "message",
    priority: "normal",
    issuedAtMs: 1000,
    expiresAtMs: 2000,
    contentRef: "artifact:sample",
  },
  null,
  2,
);

const rpc = (raw: string) =>
  JSON.stringify({
    jsonrpc: "2.0",
    method: "atlas.message.submit",
    id: 1,
    params: { envelope: raw },
  });

test("RPC passes the exact canonical envelope bytes to the trusted ledger", async () => {
  let calls = 0;
  const result = await handleMessageRpc(rpc(envelope), 1500, async (raw) => {
    assert.equal(raw, envelope);
    calls++;
    return { outcome: "duplicate" };
  });
  assert.deepEqual(result, { jsonrpc: "2.0", id: 1, result: { outcome: "duplicate" } });
  assert.equal(calls, 1);
});

test("RPC never admits expired, malformed, notification or unknown method inputs", async () => {
  let calls = 0;
  const admit = async () => {
    calls++;
    return { outcome: "eligible" };
  };
  for (const raw of [
    rpc(envelope.replace("2000", "1001")),
    "not-json",
    "[]",
    rpc(envelope).replace("atlas.message.submit", "arbitrary"),
    JSON.stringify({ jsonrpc: "2.0", method: "atlas.message.submit", params: { envelope } }),
  ]) {
    const result = await handleMessageRpc(raw, 1500, admit);
    assert.ok("error" in result);
  }
  assert.equal(calls, 0);
});

test("RPC never synthesizes a receipt on a failed ledger call", async () => {
  const result = await handleMessageRpc(rpc(envelope), 1500, async () => {
    throw new Error("offline");
  });
  assert.ok("error" in result);
  assert.equal(result.error.code, -32000);
});
