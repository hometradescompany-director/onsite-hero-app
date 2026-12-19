import type { SupabaseClient } from "@supabase/supabase-js";

export interface PropertyLinkAuthInput {
  supabase: Pick<SupabaseClient, "from" | "rpc">;
  userId: string;
  propertyId: string;
  customerId: string;
}

/**
 * Explicit server-side authority gate for linkCustomerToProperty mutations.
 *
 * Customer-facing SELECT policies (`customers_self_read`, `properties_customer_read`)
 * allow non-staff users to read their own customer/property rows, so `maybeSingle`
 * visibility alone is NOT sufficient authority to mutate links or transfer ownership.
 */
export async function assertCanLinkCustomerToProperty(
  input: PropertyLinkAuthInput,
): Promise<{ organisationId: string }> {
  const { supabase, userId, propertyId, customerId } = input;

  if (!userId) {
    throw new Error("Forbidden — authenticated staff user required.");
  }

  const staffRes = await supabase.rpc("is_staff", { _user_id: userId });
  if (staffRes.error || staffRes.data !== true) {
    throw new Error("Forbidden — staff role required to link customers to properties.");
  }

  const [propRes, custRes] = await Promise.all([
    supabase
      .from("properties")
      .select("id, organisation_id")
      .eq("id", propertyId)
      .maybeSingle(),
    supabase
      .from("customers")
      .select("id, organisation_id")
      .eq("id", customerId)
      .maybeSingle(),
  ]);

  if (propRes.error || !propRes.data || custRes.error || !custRes.data) {
    throw new Error("Forbidden — property and customer must be accessible in your active organization.");
  }

  const propOrgId = (propRes.data as { organisation_id?: string | null }).organisation_id ?? null;
  const custOrgId = (custRes.data as { organisation_id?: string | null }).organisation_id ?? null;

  if (!propOrgId || !custOrgId || propOrgId !== custOrgId) {
    throw new Error("Forbidden — property and customer must share a non-null organisation_id.");
  }

  const activeOrgRes = await supabase.rpc("in_active_org", { _org_id: propOrgId });
  if (activeOrgRes.error || activeOrgRes.data !== true) {
    throw new Error("Forbidden — caller must be in the active organization for both records.");
  }

  return { organisationId: propOrgId };
}