import assert from "node:assert/strict";
import { test } from "vitest";
import { digestBytes, digestStructure } from "../../../witness/protocol/hash";
import { observeArchiveRestore, packArchive, restoreArchive } from "../archive-spectrum";

async function pack(bytes: Uint8Array) {
  return packArchive(bytes, {
    sourceRef: "fixture/artifact",
    custodyReceiptRef: "fixture/receipt",
    sourceDigest: await digestBytes(bytes),
  });
}

test("compresses and deduplicates repeated chunks with exact restoration", async () => {
  const bytes = new Uint8Array(131072).fill(65);
  const result = await pack(bytes);
  assert.equal(result.manifest.chunks.length, 2);
  assert.equal(result.payloads.size, 1);
  const read = async (digest: string) => result.payloads.get(digest);
  assert.deepEqual(await restoreArchive(result.manifest, result.manifestDigest, read), bytes);
  const receipt = await observeArchiveRestore(result.manifest, result.manifestDigest, read);
  assert.equal(receipt.state, "restorable");
  if (receipt.state === "restorable") {
    assert.ok(receipt.payloadBytesSaved > 0);
    assert.equal(receipt.incubation.allowed, true);
    assert.equal(receipt.discovery.allowed, true);
  }
  assert.equal(receipt.deletionAuthorized, false);
  assert.equal(receipt.witnessPersistence, "not_confirmed");
});

test("missing or changed payload cannot pass the restore gate", async () => {
  const result = await pack(new Uint8Array(500).fill(120));
  const missing = async () => undefined;
  assert.equal(
    (await observeArchiveRestore(result.manifest, result.manifestDigest, missing)).state,
    "restore_failed",
  );
  const corrupt = async (digest: string) => {
    const bytes = result.payloads.get(digest)!.slice();
    bytes[0] ^= 1;
    return bytes;
  };
  await assert.rejects(restoreArchive(result.manifest, result.manifestDigest, corrupt));
});

test("manifest is pinned and source custody digest must match", async () => {
  const bytes = new Uint8Array([1, 2, 3, 4]);
  const result = await pack(bytes);
  const read = async (digest: string) => result.payloads.get(digest);
  await assert.rejects(
    restoreArchive({ ...result.manifest, sourceRef: "changed" }, result.manifestDigest, read),
  );
  const bad = { ...result.manifest, sourceBytes: 100 };
  await assert.rejects(restoreArchive(bad, await digestStructure(bad), read));
  await assert.rejects(
    packArchive(bytes, {
      sourceRef: "fixture/artifact",
      custodyReceiptRef: "fixture/receipt",
      sourceDigest: "0".repeat(64),
    }),
  );
  assert.deepEqual(await restoreArchive(result.manifest, result.manifestDigest, read), bytes);
});

test("empty artifact round-trips without inventing payloads", async () => {
  const result = await pack(new Uint8Array());
  assert.equal(result.payloads.size, 0);
  assert.deepEqual(
    await restoreArchive(result.manifest, result.manifestDigest, async () => undefined),
    new Uint8Array(),
  );
});

test("a payload reader cannot change the already pinned manifest during restore", async () => {
  const original = new Uint8Array(100).fill(42);
  const result = await pack(original);
  const read = async (digest: string) => {
    result.manifest.sourceDigest = "0".repeat(64);
    return result.payloads.get(digest);
  };
  assert.deepEqual(await restoreArchive(result.manifest, result.manifestDigest, read), original);
});
