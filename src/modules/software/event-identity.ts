// Durable event identity for append-only provenance.
//
// The session prototype derived episode ids from ledger length
// (`stw.<subject>.<steward>.<n>`). That is fine while one browser tab holds the
// whole ledger, and unsafe the moment two writers compose concurrently or a
// branch is replayed: both produce `…​.3`, and an append-only log with two
// different events under one id has lost the ability to explain itself.
//
// This module introduces a canonical identity that is:
//   - globally unique (48-bit time prefix + 80 bits of randomness)
//   - immutable once minted
//   - independent of ledger length, order or content
//   - safe under concurrent creation
//   - lexicographically sortable by mint time (Crockford base32, ULID layout)
//
// The human-readable reference (`atlas/identity.atlas/jarrod-cobb#3`) is kept
// SEPARATE and is explicitly not an identity: it may repeat across branches and
// must never be used as a key.
//
// Historical ids are NOT rewritten. `classifyEventId` types them as `legacy-counter`
// provenance so the ledger can explain why two schemes coexist.

/** Crockford base32 — no I, L, O, U. Case-insensitive, unambiguous when read aloud. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const TIME_CHARS = 10; // 48 bits
const RANDOM_CHARS = 16; // 80 bits

export const EVENT_ID_PREFIX = "stwe_";

function encodeTime(ms: number): string {
  let n = Math.floor(ms);
  const out: string[] = [];
  for (let i = 0; i < TIME_CHARS; i += 1) {
    out.push(ALPHABET[n % 32]!);
    n = Math.floor(n / 32);
  }
  return out.reverse().join("");
}

function randomBytes(count: number): Uint8Array {
  const buf = new Uint8Array(count);
  const c: Crypto | undefined =
    typeof globalThis !== "undefined" ? (globalThis.crypto as Crypto | undefined) : undefined;
  if (c && typeof c.getRandomValues === "function") {
    c.getRandomValues(buf);
    return buf;
  }
  // Fail loudly rather than minting a weak identity that looks strong.
  throw new Error(
    "No cryptographic randomness available; refusing to mint an event identity that cannot be trusted to be unique.",
  );
}

function encodeRandom(): string {
  const bytes = randomBytes(RANDOM_CHARS);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % 32]!;
  return out;
}

/**
 * Mint a canonical, immutable event identity. Never derived from the ledger,
 * so two concurrent composers cannot collide on it.
 */
export function mintEventId(at: Date | number = Date.now()): string {
  const ms = at instanceof Date ? at.getTime() : at;
  return `${EVENT_ID_PREFIX}${encodeTime(ms)}${encodeRandom()}`;
}

export const CANONICAL_EVENT_ID_PATTERN = new RegExp(
  `^${EVENT_ID_PREFIX}[${ALPHABET}]{${TIME_CHARS + RANDOM_CHARS}}$`,
);

export function isCanonicalEventId(id: string): boolean {
  return CANONICAL_EVENT_ID_PATTERN.test(id);
}

/** Mint time recoverable from the id itself, or null for a legacy id. */
export function eventIdMintedAt(id: string): string | null {
  if (!isCanonicalEventId(id)) return null;
  const time = id.slice(EVENT_ID_PREFIX.length, EVENT_ID_PREFIX.length + TIME_CHARS);
  let ms = 0;
  for (const ch of time) ms = ms * 32 + ALPHABET.indexOf(ch);
  return new Date(ms).toISOString();
}

export type EventIdScheme = "canonical" | "legacy-counter";

export interface EventIdClassification {
  id: string;
  scheme: EventIdScheme;
  /** Why the scheme is what it is. Legacy ids are preserved, never migrated. */
  note: string;
  mintedAt: string | null;
}

/**
 * Type an id rather than assume it. A legacy counter id remains valid
 * provenance; it simply carries a weaker uniqueness guarantee, and that
 * weakness is recorded instead of being hidden by a silent rewrite.
 */
export function classifyEventId(id: string): EventIdClassification {
  if (isCanonicalEventId(id)) {
    return {
      id,
      scheme: "canonical",
      note: "Globally unique, concurrency-safe, sortable by mint time.",
      mintedAt: eventIdMintedAt(id),
    };
  }
  return {
    id,
    scheme: "legacy-counter",
    note: "Minted by the session prototype from ledger length. Preserved unchanged as legacy provenance; unique only within its original ledger.",
    mintedAt: null,
  };
}

/**
 * Human-readable reference. Deliberately NOT an identity: it is derived from
 * position and may repeat across branches. Display only.
 */
export function humanEventReference(
  subjectId: string,
  stewardId: string,
  ordinal: number,
): string {
  const slug = (v: string) => v.split(".").slice(1).join("-") || v;
  return `${slug(subjectId)}/${slug(stewardId)}#${ordinal}`;
}

export const EVENT_IDENTITY_LIMITS: string[] = [
  "A canonical event id is minted, never computed from ledger length, so concurrent writers cannot collide.",
  "Historical ids are preserved exactly and typed as legacy-counter provenance; none is rewritten.",
  "A human-readable reference is a label, not a key: it is positional and may repeat across branches.",
  "Mint time is the time the identity was created, not the time the underlying real-world change began.",
];
