// Staff-only Street View generation.
//
// Pure orchestration: the staff check, the property read (as the caller, so
// organisation rules apply), storage and the paid lookup are injected. Order
// is the rule: standing, then the property, and only then any stored copy or
// paid request. Every unclear answer refuses.
import {
  addressFingerprint,
  heroCachePath,
  loadCachedHero,
  type HeroLookup,
  type HeroSize,
} from "./street-view-cache";

export type GenerateHeroResult =
  | { status: "stored" | "already_stored" }
  | { status: "refused"; reason: "not_staff" | "property_not_found" }
  | { status: "unavailable"; reason: "no_imagery" | "invalid_address" | "unavailable" | "not_stored" };

export interface GenerateHeroDeps {
  /** Result of the staff check, run as the caller. */
  checkStaff: () => Promise<unknown>;
  /** The property row as the caller may read it. */
  loadProperty: (propertyId: string) => Promise<unknown>;
  read: (path: string) => Promise<Uint8Array | null>;
  write: (path: string, bytes: Uint8Array) => Promise<boolean>;
  claim: (path: string) => Promise<boolean>;
  /** Paid lookup; must call `claimPaid` immediately before the paid request. */
  lookup: (address: string, size: HeroSize, claimPaid: () => Promise<boolean>) => Promise<HeroLookup>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function explicit(result: unknown): { ok: boolean; data: unknown } {
  if (!result || typeof result !== "object") return { ok: false, data: null };
  const { data, error } = result as { data?: unknown; error?: unknown };
  return { ok: error === null || error === undefined, data: data ?? null };
}

export async function generateHeroForProperty(
  propertyId: string,
  size: HeroSize,
  deps: GenerateHeroDeps,
): Promise<GenerateHeroResult> {
  let staff: { ok: boolean; data: unknown };
  try {
    staff = explicit(await deps.checkStaff());
  } catch {
    return { status: "refused", reason: "not_staff" };
  }
  if (!staff.ok || staff.data !== true) return { status: "refused", reason: "not_staff" };

  if (!UUID.test(propertyId)) return { status: "refused", reason: "property_not_found" };
  let found: { ok: boolean; data: unknown };
  try {
    found = explicit(await deps.loadProperty(propertyId));
  } catch {
    return { status: "refused", reason: "property_not_found" };
  }
  const row = found.data as
    | { id?: unknown; address_line1?: unknown; suburb?: unknown; state?: unknown; postcode?: unknown }
    | null;
  // The row must be the one asked for; anything else is treated as not readable.
  if (!found.ok || !row || typeof row !== "object" || row.id !== propertyId) {
    return { status: "refused", reason: "property_not_found" };
  }

  const address = [row.address_line1, row.suburb, row.state, row.postcode]
    .filter((part): part is string => typeof part === "string" && part.length > 0)
    .join(", ");
  if (address.trim().length < 6) return { status: "unavailable", reason: "invalid_address" };

  try {
    const path = heroCachePath(`property-${propertyId}`, size, await addressFingerprint(address));
    let stored = true;
    const result = await loadCachedHero(path, {
      read: deps.read,
      write: async (p, bytes) => {
        stored = await deps.write(p, bytes);
        return stored;
      },
      claim: deps.claim,
      fetchImage: (claimPaid) => deps.lookup(address, size, claimPaid),
    });
    if (!result.available) return { status: "unavailable", reason: result.reason };
    if (result.fromCache) return { status: "already_stored" };
    return stored ? { status: "stored" } : { status: "unavailable", reason: "not_stored" };
  } catch {
    return { status: "unavailable", reason: "unavailable" };
  }
}
