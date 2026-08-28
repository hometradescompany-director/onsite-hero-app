/**
 * Directional HMAC-SHA256 signature contract for Atlas ↔ HomeFlow webhooks.
 *
 * Signed material is exactly:  timestamp + "." + delivery_id + "." + raw_body
 * Comparison is constant time. Secrets are never logged or returned.
 */

export const SIGNATURE_VERSION = "v1" as const;
export const HEADER_DELIVERY_ID = "x-et-delivery-id";
export const HEADER_TIMESTAMP = "x-et-timestamp";
export const HEADER_EVENT_TYPE = "x-et-event-type";
export const HEADER_SIGNATURE_VERSION = "x-et-signature-version";
export const HEADER_SIGNATURE = "x-et-signature";

export const DEFAULT_REPLAY_TOLERANCE_SECONDS = 300;

export function signingMaterial(timestamp: string, deliveryId: string, rawBody: string): string {
  return `${timestamp}.${deliveryId}.${rawBody}`;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function computeSignature(
  secret: string,
  timestamp: string,
  deliveryId: string,
  rawBody: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(signingMaterial(timestamp, deliveryId, rawBody)),
  );
  return toHex(mac);
}

export async function signatureHeaderValue(
  secret: string,
  timestamp: string,
  deliveryId: string,
  rawBody: string,
): Promise<string> {
  return `${SIGNATURE_VERSION}=${await computeSignature(secret, timestamp, deliveryId, rawBody)}`;
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type VerificationFailure =
  | "missing_headers"
  | "unsupported_signature_version"
  | "malformed_timestamp"
  | "stale_timestamp"
  | "future_timestamp"
  | "invalid_signature"
  | "secret_not_configured";

export interface VerificationResult {
  ok: boolean;
  failure?: VerificationFailure;
  deliveryId?: string;
  timestamp?: string;
  eventType?: string | null;
}

export interface VerifyInput {
  secret: string | undefined;
  rawBody: string;
  headers: {
    deliveryId?: string | null;
    timestamp?: string | null;
    eventType?: string | null;
    signatureVersion?: string | null;
    signature?: string | null;
  };
  now?: Date;
  toleranceSeconds?: number;
}

export async function verifySignedRequest(input: VerifyInput): Promise<VerificationResult> {
  const { deliveryId, timestamp, eventType, signatureVersion, signature } = input.headers;
  if (!input.secret) return { ok: false, failure: "secret_not_configured" };
  if (!deliveryId || !timestamp || !signature) return { ok: false, failure: "missing_headers" };
  if (signatureVersion && signatureVersion !== SIGNATURE_VERSION) {
    return { ok: false, failure: "unsupported_signature_version" };
  }

  const parsedTs = Number.isFinite(Number(timestamp))
    ? new Date(Number(timestamp) * (String(timestamp).length > 12 ? 1 : 1000))
    : new Date(timestamp);
  if (Number.isNaN(parsedTs.getTime())) return { ok: false, failure: "malformed_timestamp" };

  const now = input.now ?? new Date();
  const tolerance = (input.toleranceSeconds ?? DEFAULT_REPLAY_TOLERANCE_SECONDS) * 1000;
  const skew = now.getTime() - parsedTs.getTime();
  if (skew > tolerance) return { ok: false, failure: "stale_timestamp" };
  if (skew < -tolerance) return { ok: false, failure: "future_timestamp" };

  const expected = await signatureHeaderValue(input.secret, timestamp, deliveryId, input.rawBody);
  if (!constantTimeEqual(signature.trim(), expected)) return { ok: false, failure: "invalid_signature" };

  return { ok: true, deliveryId, timestamp, eventType: eventType ?? null };
}

/** Redact anything secret-shaped before it is stored or surfaced. */
export function redactHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    const k = key.toLowerCase();
    if (k === "authorization" || k.includes("secret") || k.includes("api-key") || k === HEADER_SIGNATURE) {
      out[k] = "[redacted]";
    } else {
      out[k] = value.length > 512 ? `${value.slice(0, 512)}…` : value;
    }
  }
  return out;
}
