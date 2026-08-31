/**
 * Atlas secret derivation — HKDF-SHA-256 over Witness canonical primitives.
 * SERVER ONLY. Lives outside src/witness so the Witness protocol stays
 * host-neutral and portable; it reuses Witness canonicalisation and digests.
 *
 * A content digest is not a KDF: it is unsalted, uncontexted and fast. Atlas
 * derives internal secret material with HKDF-SHA-256 (RFC 5869) over an
 * externally provisioned root secret, with explicit domain separation so a
 * root rotation or a version bump deterministically yields new material.
 *
 * Nothing here may be imported from browser code. Root and derived bytes never
 * leave the server, never enter an event payload and never enter a receipt.
 */

import { canonicalJson, digestBytes, toHex, utf8 } from "../../witness/protocol/hash";

/** Non-secret, stable protocol salt. Changing it invalidates every derivation. */
export const ATLAS_HKDF_SALT = "atlas/witness/hkdf/v1";

/** Domain tag proving the info string belongs to Atlas secret derivation. */
export const ATLAS_HKDF_DOMAIN = "atlas_secret";

export interface DerivationContext {
  /** Stable descriptor identity, e.g. "ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET". */
  descriptorId: string;
  /** Environment / deployment identity, e.g. "production" | "development". */
  deployment: string;
  /** Monotonic derivation version. Incrementing rotates the secret. */
  version: number;
}

/** Canonical, non-secret info string. Included verbatim in receipts. */
export function derivationInfo(context: DerivationContext): string {
  return canonicalJson({
    domain: ATLAS_HKDF_DOMAIN,
    descriptorId: context.descriptorId,
    deployment: context.deployment,
    version: context.version,
  });
}

function subtle(): SubtleCrypto {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (!c?.subtle) {
    throw new Error("No Web Crypto implementation available; refusing to derive key material.");
  }
  return c.subtle;
}

/**
 * HKDF-SHA-256 over root key material. Returns raw bytes; callers encode.
 * `length` is the output length in bytes (default 32).
 */
export async function hkdfSha256(
  rootBytes: Uint8Array,
  context: DerivationContext,
  length = 32,
): Promise<Uint8Array> {
  if (rootBytes.length < 16) {
    throw new Error("Root key material is too short to derive from.");
  }
  if (length < 16 || length > 64) {
    throw new Error("Derived length must be between 16 and 64 bytes.");
  }
  if (!Number.isInteger(context.version) || context.version < 1) {
    throw new Error("Derivation version must be a positive integer.");
  }
  const ikm = await subtle().importKey("raw", new Uint8Array(rootBytes).buffer as ArrayBuffer, "HKDF", false, [
    "deriveBits",
  ]);
  const bits = await subtle().deriveBits(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(utf8(ATLAS_HKDF_SALT)).buffer as ArrayBuffer,
      info: new Uint8Array(utf8(derivationInfo(context))).buffer as ArrayBuffer,
    },
    ikm,
    length * 8,
  );
  return new Uint8Array(bits);
}

/** base64url encoding, the shape most Atlas consumers expect. */
export function encodeBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function encodeHex(bytes: Uint8Array): string {
  return toHex(bytes);
}

/**
 * Non-reversible fingerprint of a secret value. Truncated SHA-256, hex.
 * Safe to publish: it identifies a version, it cannot reconstruct the value.
 */
export async function secretFingerprint(value: string | Uint8Array): Promise<string> {
  const bytes = typeof value === "string" ? utf8(value) : value;
  const full = await digestBytes(bytes);
  return `sha256:${full.slice(0, 16)}`;
}
