// Registry — subscription server functions.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";

async function requireAdmin(supabase: any, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (isAdmin) return;
  const { data: isOwner } = await supabase.rpc("has_role", { _user_id: userId, _role: "owner" });
  if (!isOwner) throw new Error("Forbidden: admin or owner role required");
}

export const listSubscriptions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { registry_kind?: string }) => ({ registry_kind: i?.registry_kind ?? null }))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("registry_subscriptions").select("*").order("created_at", { ascending: false });
    if (data.registry_kind) q = q.eq("registry_kind", data.registry_kind);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { rows: rows ?? [] };
  });

export const upsertSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: {
    registry_kind: string; event_pattern: string;
    handler?: string; notes?: string; is_active?: boolean;
  }) => {
    if (!i?.registry_kind) throw new Error("registry_kind required");
    if (!i?.event_pattern) throw new Error("event_pattern required");
    return i;
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("registry_subscriptions").upsert({
      registry_kind: data.registry_kind, event_pattern: data.event_pattern,
      handler: data.handler ?? null, notes: data.notes ?? null,
      is_active: data.is_active ?? true,
    }, { onConflict: "registry_kind,event_pattern" }).select("*").single();
    if (error) throw new Error(error.message);
    await adminEmitEvents([{
      name: "registry.subscription_changed", pillar: "steward",
      cellKind: data.registry_kind,
      payload: { event_pattern: data.event_pattern, is_active: data.is_active ?? true },
    }], { actorUserId: context.userId });
    return { row };
  });
