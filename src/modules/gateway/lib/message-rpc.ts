import { parseEnvelope } from "../../../contracts/message-envelope/v1/index.ts";

/** JSON-RPC framing for the canonical message envelope. This is not an
 * endpoint or a new admission implementation. A transport must authenticate
 * the caller and invoke the existing durable ledger with the exact envelope
 * bytes and its existing authorization proof.
 */
export async function handleMessageRpc(
  raw: string,
  nowMs: number,
  admit: (rawEnvelope: string) => Promise<unknown>,
): Promise<
  | { jsonrpc: "2.0"; id: string | number | null; result: unknown }
  | { jsonrpc: "2.0"; id: string | number | null; error: { code: number; message: string } }
> {
  const error = (id: string | number | null, code: number, message: string) => ({
    jsonrpc: "2.0" as const,
    id,
    error: { code, message },
  });
  if (new TextEncoder().encode(raw).byteLength > 8192)
    return error(null, -32600, "Request too large");
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return error(null, -32700, "Parse error");
  }
  if (!value || typeof value !== "object" || Array.isArray(value))
    return error(null, -32600, "Invalid request");
  const request = value as Record<string, unknown>;
  const id =
    (typeof request.id === "string" && request.id.length > 0 && request.id.length <= 128) ||
    (typeof request.id === "number" && Number.isSafeInteger(request.id))
      ? (request.id as string | number)
      : null;
  // Notifications and batches are intentionally unsupported: every invocation
  // must carry a correlation ID, and its durable outcome is independent.
  if (request.jsonrpc !== "2.0" || id === null || Object.keys(request).length !== 4)
    return error(null, -32600, "Invalid request");
  if (request.method !== "atlas.message.submit") return error(id, -32601, "Method not found");
  if (!request.params || typeof request.params !== "object" || Array.isArray(request.params))
    return error(id, -32602, "Invalid params");
  const params = request.params as Record<string, unknown>;
  if (Object.keys(params).length !== 1 || typeof params.envelope !== "string")
    return error(id, -32602, "Invalid params");
  const parsed = parseEnvelope(params.envelope, nowMs);
  if ("reason" in parsed) return error(id, -32602, "Invalid envelope");
  try {
    // Preserve exactly the bytes authenticated by the canonical ledger.
    return { jsonrpc: "2.0", id, result: await admit(params.envelope) };
  } catch {
    return error(id, -32000, "Admission outcome unavailable");
  }
}
