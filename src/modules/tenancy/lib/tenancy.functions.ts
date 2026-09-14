// Tenancy server functions — memberships and the active business context.
// Every call acts as the signed-in user; the database enforces the same rules.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface MyOrganisation {
  id: string;
  name: string;
  slug: string;
  is_synthetic: boolean;
  role: string;
  state: string;
  active: boolean;
}

export const listMyOrganisations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyOrganisation[]> => {
    const { supabase, userId } = context;
    const [{ data: memberships }, { data: ctx }] = await Promise.all([
      supabase
        .from("organisation_memberships")
        .select("organisation_id,role,state,organisations(id,name,slug,is_synthetic)")
        .eq("user_id", userId),
      supabase.from("organisation_active_context").select("organisation_id").eq("user_id", userId).maybeSingle(),
    ]);
    const activeId = (ctx as { organisation_id?: string } | null)?.organisation_id ?? null;
    return ((memberships ?? []) as any[])
      .filter((m) => m.organisations)
      .map((m) => ({
        id: m.organisations.id,
        name: m.organisations.name,
        slug: m.organisations.slug,
        is_synthetic: !!m.organisations.is_synthetic,
        role: m.role,
        state: m.state,
        active: m.organisations.id === activeId,
      }));
  });

export const switchOrganisation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { organisationId: string }) => {
    if (!d?.organisationId || typeof d.organisationId !== "string") throw new Error("organisationId is required");
    return { organisationId: d.organisationId };
  })
  .handler(async ({ data, context }) => {
    // Membership is validated inside the database function, not here.
    const { data: result, error } = await context.supabase.rpc("set_active_organisation", {
      _org_id: data.organisationId,
    });
    if (error) return { ok: false, reason: error.message };
    return result as { ok: boolean; reason?: string; organisation_id?: string };
  });
