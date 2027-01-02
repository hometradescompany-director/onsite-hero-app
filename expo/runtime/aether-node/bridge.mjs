/**
 * Aether Local Runtime v1 — Node 26 sidecar for Termux / WSL.
 * No shell, remote destinations, cloud commands, sensor access or Atlas writes.
 */
import { createServer } from "node:http";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { constants, closeSync, fsyncSync, fstatSync, mkdirSync, openSync, readFileSync, writeSync } from "node:fs";
import { homedir, platform, arch } from "node:os";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const CONTRACT = "aether.local-runtime/v1";
export const PORT = 18787;
const ATLAS_COMMIT = "495016551eddc12ebf252964ee008563c76c6451";
const HERMES_FILES = Object.freeze({
  atlas: "e53b2bedab74ce9fdb2eaedfac762056eff3b6f2195941c7d1ca37d99e81ebb0",
  "hermes.py": "eb6b6d42c358ac7401fcd19a5587383d5cf47ae24420f792f77e328d86cdf04e",
  "artifacts/reference.json": "046821cbabd60488f924129e42ee63558b5a9c06e6e722cdf1672d45b008e746",
});
const ROUTES = new Map([
  ["/v1/runtime", "runtime"],
  ["/v1/atlas-doctor", "atlas-doctor"],
  ["/v1/hermes-map", "hermes-map"],
]);
const run = promisify(execFile);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

export function requireNode26(version = process.versions.node) {
  if (!/^26\.\d+\.\d+$/.test(version)) throw new Error("Node.js 26.x is required");
}

function tokenMatches(auth, token) {
  const given = typeof auth === "string" ? auth : "";
  if (!/^Bearer [0-9a-f]{64}$/.test(given)) return false;
  return timingSafeEqual(Buffer.from(given.slice(7)), Buffer.from(token));
}

function verifyHermes(root) {
  for (const [name, expected] of Object.entries(HERMES_FILES)) {
    if (sha256(readFileSync(join(root, name))) !== expected) throw new Error("Hermes ancestry mismatch");
  }
}

async function observe(operation, hermesRoot) {
  if (operation === "runtime") {
    return {
      node: process.versions.node,
      platform: platform(),
      architecture: arch(),
      uptimeSeconds: Math.floor(process.uptime()),
      sha256SelfTest: sha256("abc") === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    };
  }
  if (!hermesRoot) throw new Error("Hermes not configured");
  verifyHermes(hermesRoot);
  const args = operation === "atlas-doctor" ? ["doctor"] : ["hermes", "map"];
  const { stdout } = await run("python3", ["-E", "-s", "-B", join(hermesRoot, "atlas"), ...args], {
    cwd: hermesRoot,
    timeout: 4000,
    maxBuffer: 16_384,
    windowsHide: true,
  });
  const result = JSON.parse(stdout);
  if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error("Invalid Hermes observation");
  return { upstreamCommit: ATLAS_COMMIT, observation: result };
}

function appendReceipt(file, operation, status, payload) {
  const receipt = {
    schema: "aether.local-witness/v1",
    id: randomUUID(),
    at: new Date().toISOString(),
    operation,
    status,
    node: process.versions.node,
    payloadSha256: sha256(JSON.stringify(payload)),
    remoteCalls: 0,
    spineWrites: 0,
  };
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const fd = openSync(file, constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND | constants.O_NOFOLLOW, 0o600);
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || (info.mode & 0o077) !== 0) throw new Error("Receipt path is not private");
    const line = JSON.stringify(receipt) + "\n";
    if (writeSync(fd, line) !== Buffer.byteLength(line)) throw new Error("Incomplete receipt write");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  return receipt;
}

function respond(res, code, data) {
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Connection": "close",
  });
  res.end(JSON.stringify(data));
}

/** Exported for protocol tests; only the CLI entry point starts a production sidecar. */
export function createBridgeServer({ token, hermesRoot, receiptFile }) {
  if (!/^[0-9a-f]{64}$/.test(token)) throw new Error("A 256-bit session token is required");
  let inFlight = false;
  return createServer({ maxHeaderSize: 4096, requestTimeout: 6000, headersTimeout: 3000 }, async (req, res) => {
    if (req.socket.remoteAddress !== "127.0.0.1" || req.headers.host !== "127.0.0.1:" + req.socket.localPort)
      return respond(res, 403, { error: "loopback-only" });
    if (!tokenMatches(req.headers.authorization, token))
      return respond(res, 401, { error: "session-required" });
    if (req.method !== "GET" || req.headers["transfer-encoding"] || (req.headers["content-length"] && req.headers["content-length"] !== "0"))
      return respond(res, 405, { error: "observation-only" });
    const operation = ROUTES.get(req.url);
    if (!operation) return respond(res, 404, { error: "unknown-operation" });
    if (inFlight) return respond(res, 429, { error: "observation-in-progress" });
    inFlight = true;
    try {
      let status = "observed";
      let payload;
      try {
        payload = await observe(operation, hermesRoot);
      } catch {
        status = "unavailable";
        payload = { reason: "Runtime or pinned Hermes source unavailable; no fallback executed." };
      }
      let receipt;
      try {
        receipt = appendReceipt(receiptFile, operation, status, payload);
      } catch {
        return respond(res, 503, { error: "receipt-unavailable" });
      }
      return respond(res, 200, { contract: CONTRACT, operation, status, payload, receipt: receipt.id, observedAt: receipt.at });
    } finally {
      inFlight = false;
    }
  });
}

function main() {
  requireNode26();
  const argv = process.argv.slice(2);
  if (argv.length > 1) throw new Error("Usage: node bridge.mjs [trusted Atlas scripts/hermes directory]");
  const hermesRoot = argv[0] ? resolve(argv[0]) : undefined;
  if (hermesRoot) verifyHermes(hermesRoot);
  const token = randomBytes(32).toString("hex");
  const receiptFile = join(homedir(), ".local", "state", "aether-genesis", "witness.jsonl");
  const server = createBridgeServer({ token, hermesRoot, receiptFile });
  server.on("error", () => { console.error("Aether could not bind the local runtime."); process.exitCode = 1; });
  server.listen(PORT, "127.0.0.1", () => {
    console.log("Aether Node " + process.versions.node + " at 127.0.0.1:" + PORT);
    console.log("Hermes: " + (hermesRoot ? "pinned source verified" : "not configured"));
    console.log("Session token (enter locally in Aether; expires when this process stops): " + token);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
