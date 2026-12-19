// Street View hero cache.
//
// The portal page is opened with a link, not a sign-in, so the paid imagery
// request must not repeat on every visit. One image per property, size and
// address is stored privately; later visits read the stored copy and contact
// the mapping service not at all. Pure orchestration: storage and the paid
// lookup are injected so the rule is testable.

export type HeroSize = "hero" | "twin";

export type HeroLookup =
  | { available: true; bytes: Uint8Array; panoId: string | null }
  | { available: false; reason: "no_imagery" | "invalid_address" | "unavailable" };

export interface HeroCacheDeps {
  /** Stored image bytes, or null when nothing is stored (or storage failed). */
  read: (path: string) => Promise<Uint8Array | null>;
  /** Persist the image. Returns false when it could not be stored. */
  write: (path: string, bytes: Uint8Array) => Promise<boolean>;
  /** The paid lookup. Called only on a cache miss. */
  fetchImage: () => Promise<HeroLookup>;
}

const OWNER_KEY_PATTERN = /^(property|customer)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function addressFingerprint(address: string): Promise<string> {
  const normal = address.trim().toLowerCase().replace(/\s+/g, " ");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normal));
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Storage path for one property, size and address. Never built from caller text. */
export function heroCachePath(ownerKey: string, size: HeroSize, fingerprint: string): string {
  if (!OWNER_KEY_PATTERN.test(ownerKey)) throw new Error("Invalid hero cache owner");
  if (!/^[0-9a-f]{16}$/.test(fingerprint)) throw new Error("Invalid hero cache fingerprint");
  return `street-view/${ownerKey}/${size}-${fingerprint}.jpg`;
}

export async function loadCachedHero(
  path: string,
  deps: HeroCacheDeps,
): Promise<HeroLookup & { fromCache?: boolean }> {
  const stored = await deps.read(path);
  if (stored && stored.byteLength >= 1024) {
    return { available: true, bytes: stored, panoId: null, fromCache: true };
  }
  const fresh = await deps.fetchImage();
  if (!fresh.available) return fresh;
  const kept = await deps.write(path, fresh.bytes);
  if (!kept) console.error("[street-view] image could not be stored; the next visit will request it again");
  return { ...fresh, fromCache: false };
}
