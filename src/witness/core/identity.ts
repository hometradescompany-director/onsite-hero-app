/**
 * Witness Core — device signing identity.
 *
 * Every entry is signed by the device that recorded it, so an entry is
 * attributable to a device identity rather than merely internally consistent.
 * The private key stays on the device and never enters the log.
 */

import { WitnessError } from "../protocol/errors";
import { canonicalJson, digestStructure, fromHex, toHex, utf8 } from "../protocol/hash";
import type { DeviceIdentity, EntrySignature } from "../protocol/types";
import { SIGNATURE_SUITE } from "../protocol/version";
import { absent, present, type Known } from "../protocol/absence";

const ALGORITHM = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIGN_PARAMS = { name: "ECDSA", hash: "SHA-256" } as const;

function subtle(): SubtleCrypto {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (!c?.subtle) throw new WitnessError("CRYPTO_UNAVAILABLE", "Web Crypto is required to sign observations.");
  return c.subtle;
}

export interface DeviceKeyMaterial {
  readonly identity: DeviceIdentity;
  readonly privateKey: CryptoKey;
  /** Exported private key, for the caller to persist under device-local protection. */
  readonly privateKeyJwk: JsonWebKey;
}

/** Device id is derived from the public key, so it cannot be claimed by another device. */
export async function deriveDeviceId(publicKeyJwk: JsonWebKey): Promise<string> {
  const thumbprint = await digestStructure({ crv: publicKeyJwk.crv, kty: publicKeyJwk.kty, x: publicKeyJwk.x, y: publicKeyJwk.y });
  return `wdev_${thumbprint.slice(0, 32)}`;
}

export async function createDeviceIdentity(options?: {
  readonly label?: string;
  readonly createdAt?: string;
}): Promise<DeviceKeyMaterial> {
  const pair = await subtle().generateKey(ALGORITHM, true, ["sign", "verify"]);
  const publicKeyJwk = (await subtle().exportKey("jwk", pair.publicKey)) as JsonWebKey;
  const privateKeyJwk = (await subtle().exportKey("jwk", pair.privateKey)) as JsonWebKey;
  const createdAt = options?.createdAt ?? new Date().toISOString();
  const label: Known<string> = options?.label
    ? present(options.label)
    : absent("NEVER_EXISTED", "No operator label was supplied when this device identity was created.", createdAt);
  return {
    identity: {
      deviceId: await deriveDeviceId(publicKeyJwk),
      publicKeyJwk,
      signatureSuite: SIGNATURE_SUITE,
      createdAt,
      label,
    },
    privateKey: pair.privateKey,
    privateKeyJwk,
  };
}

export async function importPrivateKey(privateKeyJwk: JsonWebKey): Promise<CryptoKey> {
  return subtle().importKey("jwk", privateKeyJwk, ALGORITHM, true, ["sign"]);
}

export async function importPublicKey(publicKeyJwk: JsonWebKey): Promise<CryptoKey> {
  return subtle().importKey("jwk", publicKeyJwk, ALGORITHM, true, ["verify"]);
}

/** Sign an entry hash. The signature covers the hash, which covers the whole entry. */
export async function signEntryHash(
  entryHash: string,
  deviceId: string,
  privateKey: CryptoKey,
): Promise<EntrySignature> {
  const sig = await subtle().sign(SIGN_PARAMS, privateKey, new Uint8Array(utf8(entryHash)).buffer);
  return { suite: SIGNATURE_SUITE, deviceId, value: toHex(new Uint8Array(sig)) };
}

export async function verifyEntrySignature(
  entryHash: string,
  signature: EntrySignature,
  publicKeyJwk: JsonWebKey,
): Promise<boolean> {
  if (signature.suite !== SIGNATURE_SUITE) return false;
  try {
    const key = await importPublicKey(publicKeyJwk);
    return await subtle().verify(
      SIGN_PARAMS,
      key,
      new Uint8Array(fromHex(signature.value)).buffer,
      new Uint8Array(utf8(entryHash)).buffer,
    );
  } catch {
    return false;
  }
}

/** Portable, log-safe description of a device: public material only. */
export function publicIdentityRecord(identity: DeviceIdentity): string {
  return canonicalJson({
    deviceId: identity.deviceId,
    publicKeyJwk: identity.publicKeyJwk,
    signatureSuite: identity.signatureSuite,
    createdAt: identity.createdAt,
  });
}
