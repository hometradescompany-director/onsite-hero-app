// Trade-business tenancy — the Trade Hub's business-account identity layer.
//
// Ownership boundary: this module owns *business account identity*, membership
// and the active-business context. It does NOT own CRM records (customers,
// properties, jobs, quotes, invoices keep their own truth owners) and it does
// NOT own Atlas-wide identity (src/modules/software/registry.ts).

export type OrganisationStatus = "active" | "archived";
export type MembershipState = "active" | "inactive";

export interface Organisation {
  id: string;
  slug: string;
  name: string;
  legal_name: string | null;
  status: OrganisationStatus;
  is_synthetic: boolean;
  fixture_id: string | null;
  source_seed: string | null;
  period_start: string | null;
  period_end: string | null;
  timezone: string;
  currency: string;
  gst_rate: number;
  notes: string | null;
}

export interface OrganisationMembership {
  id: string;
  organisation_id: string;
  user_id: string;
  role: string;
  state: MembershipState;
}

export interface ActiveOrganisationContext {
  user_id: string;
  organisation_id: string;
  switched_at: string;
}

/**
 * A user may belong to many businesses but operates in exactly one.
 * Switching is refused unless an *active* membership exists — the same rule
 * is enforced in the database by `public.set_active_organisation`.
 */
export function mayActivate(
  memberships: Pick<OrganisationMembership, "organisation_id" | "state">[],
  organisationId: string,
): boolean {
  return memberships.some((m) => m.organisation_id === organisationId && m.state === "active");
}

/** Membership never implies authority beyond the business it names. */
export const MEMBERSHIP_WITHHELD = [
  "cross-organisation read or write of operational records",
  "platform administration across tenants",
  "any Atlas-level authority (identity, seeds, deployment, security actions)",
] as const;
