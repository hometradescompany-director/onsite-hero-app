import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createBridgeServer, requireNode26, CONTRACT } from "./bridge.mjs";

const token = "a".repeat(64);
test("Node 26 is mandatory for production entry", () => {
  assert.doesNotThrow(() => requireNode26("26.3.1"));
  for (const invalid of ["24.24.0", "25.0.0", "27.0.0", "26.1.0-pre", ""]) assert.throws(() => requireNode26(invalid));
});

async function withServer(fn, hermesRoot) {
  const dir = mkdtempSync(join(tmpdir(), "aether-test-"));
  const receiptFile = join(dir, "witness.jsonl");
  const server = createBridgeServer({ token, hermesRoot, receiptFile });
  await new Promise((done, fail) => { server.once("error", fail); server.listen(0, "127.0.0.1", done); });
  const url = "http://127.0.0.1:" + server.address().port;
  const request = (path, options = {}) => fetch(url + path, { ...options, headers: { Authorization: "Bearer " + token, ...options.headers } });
  try { await fn(request, receiptFile); }
  finally { await new Promise((done) => server.close(done)); rmSync(dir, { recursive: true, force: true }); }
}

test("runtime returns actual version, cryptographic self-test and private receipt", async () => {
  await withServer(async (request, file) => {
    const res = await request("/v1/runtime");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.contract, CONTRACT);
    assert.equal(body.payload.node, process.versions.node);
    assert.equal(body.payload.sha256SelfTest, true);
    const receipt = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(receipt.id, body.receipt);
    assert.equal(receipt.remoteCalls, 0);
    assert.equal(receipt.spineWrites, 0);
    assert.ok(!readFileSync(file, "utf8").includes(token));
  });
});

test("request surface rejects unknown authentication, methods, paths and query strings", async () => {
  await withServer(async (request) => {
    assert.equal((await request("/v1/runtime", { headers: { Authorization: "Bearer " + "0".repeat(64) } })).status, 401);
    assert.equal((await request("/v1/runtime", { method: "POST", body: "anything" })).status, 405);
    assert.equal((await request("/v1/runtime?command=anything")).status, 404);
    assert.equal((await request("/v1/shell")).status, 404);
  });
});

test("unconfigured Hermes produces witnessed unavailability, not simulated output", async () => {
  await withServer(async (request, file) => {
    const res = await request("/v1/hermes-map");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "unavailable");
    assert.equal(JSON.parse(readFileSync(file, "utf8")).status, "unavailable");
  });
});

test("modified Hermes source is refused before Python execution", async () => {
  const root = mkdtempSync(join(tmpdir(), "aether-modified-"));
  try {
    mkdirSync(join(root, "artifacts"));
    writeFileSync(join(root, "atlas"), "raise Exception('must not execute')");
    await withServer(async (request) => {
      const r = await request("/v1/atlas-doctor");
      assert.equal((await r.json()).status, "unavailable");
    }, root);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("authentic pinned Atlas doctor and Hermes map, if supplied", { skip: !process.env.AETHER_TEST_HERMES_ROOT }, async () => {
  await withServer(async (request, file) => {
    const doctor = await (await request("/v1/atlas-doctor")).json();
    const map = await (await request("/v1/hermes-map")).json();
    assert.equal(doctor.status, "observed");
    assert.equal(map.status, "observed");
    assert.equal(doctor.payload.observation.authority, "user-space; no automatic elevation");
    assert.equal(map.payload.observation.authority, "local documentation map; no cloud account queried");
    assert.equal(readFileSync(file, "utf8").trim().split("\n").length, 2);
  }, process.env.AETHER_TEST_HERMES_ROOT);
});

test("a receipt write failure never returns a successful observation", async () => {
  await withServer(async (request, file) => {
    mkdirSync(file);
    assert.equal((await request("/v1/runtime")).status, 503);
  });
});
