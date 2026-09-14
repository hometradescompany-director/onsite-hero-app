// Natural-key resolution for fixture ingestion — pure, no I/O.
//
// WHY THIS EXISTS
//   The importer previously treated "absent from the ledger" as "absent from
//   the database". That produced a second canonical customer per source
//   identity on the TestBrush book. Source identity must resolve to an
//   existing canonical entity *before* a create is considered.
//
// It deliberately reuses the normalisation already established in
// `src/modules/entity-core/lib/entities.functions.ts` (email → phone → name)
// rather than inventing a parallel matcher, and mirrors the database's own
// `public.normalize_address` for property identity.

/** Same normalisation as entity-core's duplicate finder. */
export const normEmail = (e?: unknown) =>
  (typeof e === "string" ? e : "").trim().toLowerCase() || null;
export const normPhone = (p?: unknown) =>
  (typeof p === "string" ? p : "").replace(/[^0-9]/g, "") || null;
export const normName = (n?: unknown) =>
  (typeof n === "string" ? n : "").trim().toLowerCase().replace(/\s+/g, " ") || null;

/**
 * Mirror of `public.normalize_address(text)`:
 *   lower(regexp_replace(addr, '[^a-zA-Z0-9]+', '', 'g'))
 * applied to `address_line1 || coalesce(suburb,'') || coalesce(postcode,'')`,
 * which is exactly the stored generated column `properties.address_hash`.
 */
export function normalizeAddress(addr: string): string {
  return addr.replace(/[^a-zA-Z0-9]+/g, "").toLowerCase();
}

export function addressHashOf(parts: {
  address_line1?: unknown;
  suburb?: unknown;
  postcode?: unknown;
}): string | null {
  const line1 = typeof parts.address_line1 === "string" ? parts.address_line1.trim() : "";
  if (!line1) return null;
  const suburb = typeof parts.suburb === "string" ? parts.suburb : "";
  const postcode = typeof parts.postcode === "string" ? parts.postcode : "";
  return normalizeAddress(line1 + suburb + postcode);
}

export interface CustomerCandidate {
  id: string;
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  address?: unknown;
}

export type ResolutionKind = "adopt" | "ambiguous" | "none";

export interface Resolution {
  kind: ResolutionKind;
  canonical_id?: string;
  candidates?: string[];
  /** Which natural key carried the decision. */
  matched_on?: string;
  reason?: string;
}

const NONE: Resolution = { kind: "none" };

/**
 * High-confidence, org-scoped customer resolution. `candidates` MUST already
 * be restricted to the target organisation — this function never reasons
 * about organisations and so can never be the thing that crosses one.
 *
 * Tiers, highest confidence first: exact normalised email → normalised phone →
 * normalised name + normalised address. More than one candidate inside the
 * winning tier is `ambiguous` (a human decision), never an insert.
 */
export function resolveCustomer(
  payload: Record<string, unknown>,
  candidates: CustomerCandidate[],
): Resolution {
  const email = normEmail(payload["email"]);
  const phone = normPhone(payload["phone"]);
  const name = normName(payload["name"]);
  const address = normName(payload["address"]);

  const tiers: { key: string; hits: CustomerCandidate[] }[] = [
    { key: "email", hits: email ? candidates.filter((c) => normEmail(c.email) === email) : [] },
    { key: "phone", hits: phone ? candidates.filter((c) => normPhone(c.phone) === phone) : [] },
    {
      key: "name+address",
      hits:
        name && address
          ? candidates.filter((c) => normName(c.name) === name && normName(c.address) === address)
          : [],
    },
  ];

  for (const tier of tiers) {
    if (tier.hits.length === 1) {
      return { kind: "adopt", canonical_id: tier.hits[0]!.id, matched_on: tier.key };
    }
    if (tier.hits.length > 1) {
      return {
        kind: "ambiguous",
        candidates: tier.hits.map((c) => c.id),
        matched_on: tier.key,
        reason: `ambiguous_match: ${tier.hits.length} existing customers match on ${tier.key}; refusing to adopt or insert without a human decision.`,
      };
    }
  }
  return NONE;
}

export interface PropertyCandidate {
  id: string;
  address_hash?: unknown;
}

/** Org-scoped property identity is the canonical `address_hash`. */
export function resolveProperty(
  payload: Record<string, unknown>,
  candidates: PropertyCandidate[],
): Resolution {
  const hash = addressHashOf(payload);
  if (!hash) return NONE;
  const hits = candidates.filter((c) => c.address_hash === hash);
  if (hits.length === 1) return { kind: "adopt", canonical_id: hits[0]!.id, matched_on: "address_hash" };
  if (hits.length > 1) {
    return {
      kind: "ambiguous",
      candidates: hits.map((c) => c.id),
      matched_on: "address_hash",
      reason: `ambiguous_match: ${hits.length} existing properties share one org-scoped address identity.`,
    };
  }
  return NONE;
}

export interface EdgeCandidate {
  id: string;
  customer_id?: unknown;
  property_id?: unknown;
}

/** The customer↔property edge is identified by its two already-resolved ends. */
export function resolveCustomerProperty(
  customerId: string | null,
  propertyId: string | null,
  candidates: EdgeCandidate[],
): Resolution {
  if (!customerId || !propertyId) return NONE;
  const hits = candidates.filter((c) => c.customer_id === customerId && c.property_id === propertyId);
  if (hits.length >= 1) {
    return { kind: "adopt", canonical_id: hits[0]!.id, matched_on: "customer_id+property_id" };
  }
  return NONE;
}

/** Which record types participate in resolve-before-create in this pass. */
export const RESOLVABLE_TYPES = ["customer", "property", "customer_property"] as const;
