/**
 * Witness Core — durable entry identity.
 *
 * Identities are minted, never derived from log length: two devices recording
 * offline at the same moment must not collide, and a replayed branch must not
 * reuse an id. Layout is ULID-like (48-bit time prefix + 80 bits randomness,
 * Crockford base32) so ids sort by mint time and read aloud unambiguously.
 */

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const TIME_CHARS = 10;
const RANDOM_CHARS = 16;

export const ENTRY_ID_PREFIX = "wobs_";

function encodeTime(ms: number): string {
  let n = Math.floor(ms);
  const out: string[] = [];
  for (let i = 0; i < TIME_CHARS; i += 1) {
    out.push(ALPHABET[n % 32]!);
    n = Math.floor(n / 32);
  }
  return out.reverse().join("");
}

function encodeRandom(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (!c || typeof c.getRandomValues !== "function") {
    throw new Error("No cryptographic randomness available; refusing to mint an identity that cannot be trusted to be unique.");
  }
  const bytes = new Uint8Array(RANDOM_CHARS);
  c.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % 32]!;
  return out;
}

export function mintEntryId(at: string | number | Date = Date.now()): string {
  const ms = typeof at === "string" ? Date.parse(at) : at instanceof Date ? at.getTime() : at;
  return `${ENTRY_ID_PREFIX}${encodeTime(Number.isFinite(ms) ? ms : Date.now())}${encodeRandom()}`;
}

export function mintArtifactId(at: string | number | Date = Date.now()): string {
  return `wart_${mintEntryId(at).slice(ENTRY_ID_PREFIX.length)}`;
}

export function mintDerivativeId(at: string | number | Date = Date.now()): string {
  return `wder_${mintEntryId(at).slice(ENTRY_ID_PREFIX.length)}`;
}

const PATTERN = new RegExp(`^[a-z]{4}_[${ALPHABET}]{${TIME_CHARS + RANDOM_CHARS}}$`);

export function isMintedId(value: unknown): value is string {
  return typeof value === "string" && PATTERN.test(value);
}

export function mintedAt(id: string): string | null {
  if (!isMintedId(id)) return null;
  const time = id.slice(5, 5 + TIME_CHARS);
  let ms = 0;
  for (const ch of time) ms = ms * 32 + ALPHABET.indexOf(ch);
  return new Date(ms).toISOString();
}
