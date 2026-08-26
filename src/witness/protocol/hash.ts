/**
 * Witness — canonical serialisation and content digests.
 *
 * Canonical JSON makes an entry hash reproducible on any runtime; SHA-256 over
 * that canonical form is what makes the log tamper-evident.
 */

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalise(value));
}

function canonicalise(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalise);
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) {
      if (source[key] === undefined) continue;
      out[key] = canonicalise(source[key]);
    }
    return out;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? Number(value.toFixed(9)) : null;
  }
  return value;
}

function subtle(): SubtleCrypto {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (!c?.subtle) {
    // Fail loudly: a "hash" that isn't one would make the log look trustworthy
    // while proving nothing.
    throw new Error(
      "No Web Crypto implementation available; refusing to produce a digest that cannot be trusted.",
    );
  }
  return c.subtle;
}

export function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

export function fromHex(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function utf8(input: string): Uint8Array {
  return new TextEncoder().encode(input);
}

/** SHA-256 over raw bytes, hex encoded. */
export async function digestBytes(bytes: Uint8Array | ArrayBuffer): Promise<string> {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const buffer = new Uint8Array(view).buffer;
  return toHex(new Uint8Array(await subtle().digest("SHA-256", buffer)));
}

/** SHA-256 over the canonical JSON form of a structure, hex encoded. */
export async function digestStructure(value: unknown): Promise<string> {
  return digestBytes(utf8(canonicalJson(value)));
}

export function isDigest(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}
