import { describe, expect, it } from "vitest";
import {
  computeSignature,
  constantTimeEqual,
  redactHeaders,
  signatureHeaderValue,
  signingMaterial,
  verifySignedRequest,
} from "../signature";

const SECRET = "test-secret-not-a-real-credential";
const DELIVERY = "11111111-1111-4111-8111-111111111111";
const BODY = JSON.stringify({ hello: "world" });
const NOW = new Date("2026-08-28T12:00:00.000Z");
const TS = String(Math.floor(NOW.getTime() / 1000));

async function headers(overrides: Partial<Record<string, string>> = {}) {
  return {
    deliveryId: DELIVERY,
    timestamp: TS,
    eventType: "homeflow.submission.created",
    signatureVersion: "v1",
    signature: await signatureHeaderValue(SECRET, TS, DELIVERY, BODY),
    ...overrides,
  };
}

describe("signature contract", () => {
  it("signs exactly timestamp.delivery_id.raw_body", () => {
    expect(signingMaterial("1", "d", "{}")).toBe("1.d.{}");
  });

  it("accepts a valid signature", async () => {
    const result = await verifySignedRequest({ secret: SECRET, rawBody: BODY, headers: await headers(), now: NOW });
    expect(result.ok).toBe(true);
  });

  it("rejects an invalid signature", async () => {
    const result = await verifySignedRequest({
      secret: SECRET,
      rawBody: BODY,
      headers: await headers({ signature: "v1=deadbeef" }),
      now: NOW,
    });
    expect(result).toMatchObject({ ok: false, failure: "invalid_signature" });
  });

  it("rejects a body tampered after signing (replay of a different payload)", async () => {
    const result = await verifySignedRequest({
      secret: SECRET,
      rawBody: JSON.stringify({ hello: "tampered" }),
      headers: await headers(),
      now: NOW,
    });
    expect(result.failure).toBe("invalid_signature");
  });

  it("rejects an expired timestamp outside tolerance", async () => {
    const result = await verifySignedRequest({
      secret: SECRET,
      rawBody: BODY,
      headers: await headers(),
      now: new Date(NOW.getTime() + 6 * 60 * 1000),
    });
    expect(result.failure).toBe("stale_timestamp");
  });

  it("rejects a far-future timestamp", async () => {
    const result = await verifySignedRequest({
      secret: SECRET,
      rawBody: BODY,
      headers: await headers(),
      now: new Date(NOW.getTime() - 10 * 60 * 1000),
    });
    expect(result.failure).toBe("future_timestamp");
  });

  it("rejects missing headers and unsupported signature versions", async () => {
    expect((await verifySignedRequest({ secret: SECRET, rawBody: BODY, headers: {}, now: NOW })).failure).toBe(
      "missing_headers",
    );
    expect(
      (
        await verifySignedRequest({
          secret: SECRET,
          rawBody: BODY,
          headers: await headers({ signatureVersion: "v2" }),
          now: NOW,
        })
      ).failure,
    ).toBe("unsupported_signature_version");
  });

  it("refuses when no secret is configured", async () => {
    const result = await verifySignedRequest({ secret: undefined, rawBody: BODY, headers: await headers(), now: NOW });
    expect(result.failure).toBe("secret_not_configured");
  });

  it("uses length-safe constant-time comparison", () => {
    expect(constantTimeEqual("abc", "abc")).toBe(true);
    expect(constantTimeEqual("abc", "abd")).toBe(false);
    expect(constantTimeEqual("abc", "abcd")).toBe(false);
  });

  it("redacts secret-shaped headers", () => {
    const out = redactHeaders({ Authorization: "Bearer abc", "X-ET-Signature": "v1=abc", "content-type": "application/json" });
    expect(out["authorization"]).toBe("[redacted]");
    expect(out["x-et-signature"]).toBe("[redacted]");
    expect(out["content-type"]).toBe("application/json");
  });

  it("produces a stable hex digest", async () => {
    const a = await computeSignature(SECRET, TS, DELIVERY, BODY);
    const b = await computeSignature(SECRET, TS, DELIVERY, BODY);
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
});
