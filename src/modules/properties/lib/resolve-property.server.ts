// Organisation-scoped property resolution over the privileged resolver RPC.
// The caller's staff role and active organisation are verified with the
// caller's own client; a match owned by another organisation is never returned.
import type { SupabaseClient } from "@supabase/supabase-js";

export interface ResolvedProperty { propertyId: string; created: boolean }

export async function resolvePropertyForCaller(
  caller: SupabaseClient<any>,
  userId: string,
  address: { address_line1: string; suburb?: string; state?: string; postcode?: string },
): Promise<ResolvedProperty | null> {
  const [staff, org] = await Promise.all([
    caller.rpc("is_staff", { _user_id: userId }),
    caller.rpc("active_organisation_id", { _user_id: userId }),
  ]);
  if (staff.error || staff.data !== true) throw new Error("Forbidden: staff role required");
  const orgId = typeof org.data === "string" ? org.data : null;
  if (org.error || !orgId) throw new Error("No active organisation — choose one first.");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: resolved, error } = await supabaseAdmin.rpc("resolve_or_create_property_in_org" as never, {
    _org_id: orgId,
    _address_line1: address.address_line1,
    _suburb: address.suburb ?? undefined,
    _state: address.state ?? undefined,
    _postcode: address.postcode ?? undefined,
  } as never);
  if (error) throw new Error("Property could not be resolved.");
  const row = (Array.isArray(resolved) ? resolved[0] : resolved) as { property_id?: string; created?: boolean } | undefined;
  const propertyId = (row?.property_id as string | undefined) ?? null;
  if (!propertyId) return null;

  const { data: prop, error: ownerError } = await supabaseAdmin
    .from("properties").select("organisation_id").eq("id", propertyId).maybeSingle();
  if (ownerError || !prop || !("organisation_id" in prop)) {
    throw new Error("Property ownership could not be verified.");
  }
  const owner = prop.organisation_id;
  if (owner === null) {
    if (row?.created !== true) throw new Error("Property ownership could not be verified.");
    const { data: assigned, error: assignError } = await supabaseAdmin
      .from("properties").update({ organisation_id: orgId }).eq("id", propertyId)
      .is("organisation_id", null).select("organisation_id").maybeSingle();
    if (assignError || assigned?.organisation_id !== orgId) {
      throw new Error("Property ownership could not be verified.");
    }
  } else if (owner !== orgId) {
    // Never reveal another organisation's property reference.
    throw new Error("This address is held by another organisation and cannot be linked.");
  }
  return { propertyId, created: Boolean(row?.created) };
}
