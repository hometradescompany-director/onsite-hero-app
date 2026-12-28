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
  /**
   * Take the one-time right to make the paid request for this path. Returns
   * false when it was already taken (or could not be recorded), in which case
   * the paid request must not be made.
   */
  claim?: (path: string) => Promise<boolean>;
  /**
   * The lookup. Called only on a cache miss; it must call `claimPaid` and
   * stop when that returns false, immediately before the paid request.
   */
  fetchImage: (claimPaid: () => Promise<boolean>) => Promise<HeroLookup>;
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

/** Marker recording that the paid request for this image has been spent. */
export function heroClaimPath(path: string): string {
  return `${path}.claim`;
}

export async function loadCachedHero(
  path: string,
  deps: HeroCacheDeps,
): Promise<HeroLookup & { fromCache?: boolean }> {
  const stored = await deps.read(path);
  if (stored && stored.byteLength >= 1024) {
    return { available: true, bytes: stored, panoId: null, fromCache: true };
  }
  const fresh = await deps.fetchImage(async () => {
    if (!deps.claim) return true;
    try {
      return (await deps.claim(heroClaimPath(path))) === true;
    } catch {
      return false;
    }
  });
  if (!fresh.available) return fresh;
  const kept = await deps.write(path, fresh.bytes);
  if (!kept) console.error("[street-view] image could not be stored; the next visit will request it again");
  return { ...fresh, fromCache: false };
}

/**
 * Stored copy only. Used by the customer portal, where a link is not a
 * sign-in: a missing image, a storage error or a thrown read all answer
 * "unavailable" and nothing else is contacted.
 */
export async function readStoredHero(
  path: string,
  read: (path: string) => Promise<Uint8Array | null>,
): Promise<HeroLookup> {
  try {
    const stored = await read(path);
    if (stored && stored.byteLength >= 1024) return { available: true, bytes: stored, panoId: null };
  } catch {
    // fall through to the safe answer
  }
  return { available: false, reason: "unavailable" };
}
