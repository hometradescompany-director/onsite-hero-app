/**
 * CropZero — dependency-free canonical serialisation + stable digest.
 * Used for deterministic plan identity. Not a cryptographic hash.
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
    // Stabilise float noise so equivalent plans hash identically.
    return Number.isFinite(value) ? Number(value.toFixed(9)) : null;
  }
  return value;
}

/** FNV-1a 64-bit style digest over the canonical form, hex encoded. */
export function stableDigest(value: unknown): string {
  const input = canonicalJson(value);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 = (h1 ^ c) >>> 0;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (h2 + Math.imul(c + i, 0x85ebca6b)) >>> 0;
    h2 = ((h2 << 13) | (h2 >>> 19)) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}
