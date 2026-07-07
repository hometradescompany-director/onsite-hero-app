// Registry — runtime status controls (graduate / demote / annotate).
// The TS manifest is authoritative for shape; runtime status tracks the
// operational lifecycle inside `registry_definitions`.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import { getRegistry } from "../manifest";
import type { RegistryStatus } from "../types";

const ALLOWED: RegistryStatus[] = ["live", "partial", "contract", "planned"];

async function requireAdmin(supabase: any, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (isAdmin) return;
  const { data: isOwner } = await supabase.rpc("has_role", { _user_id: userId, _role: "owner" });
  if (!isOwner) throw new Error("Forbidden: admin or owner role required");
}

/** Change the runtime status of a registry (admin/owner). No manifest mutation. */
export const setRegistryStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { kind: string; status: RegistryStatus; reason?: string }) => {
    const kind = String(i?.kind ?? "");
    const status = i?.status;
    if (!kind) throw new Error("kind required");
    if (!ALLOWED.includes(status)) throw new Error(`invalid status '${status}'`);
    if (!getRegistry(kind)) throw new Error(`unknown registry '${kind}'`);
    return { kind, status, reason: i?.reason ?? null };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: prev } = await supabaseAdmin
      .from("registry_definitions").select("status").eq("kind", data.kind).maybeSingle();

    const { data: row, error } = await supabaseAdmin
      .from("registry_definitions")
      .update({
        status: data.status,
        promoted_at: data.status === "live" || data.status === "contract"
          ? new Date().toISOString() : null,
      })
      .eq("kind", data.kind).select("*").single();
    if (error) throw new Error(error.message);

    await adminEmitEvents([{
      name: "registry.promoted",
      pillar: "steward",
      cellKind: data.kind,
      payload: { from: (prev as any)?.status ?? "unknown", to: data.status, reason: data.reason },
    }], { actorUserId: context.userId });

    return { row };
  });

/** Convenience: contract → live. */
export const graduateRegistry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { kind: string; reason?: string }) => {
    if (!i?.kind) throw new Error("kind required");
    return { kind: String(i.kind), reason: i?.reason ?? null };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prev } = await supabaseAdmin
      .from("registry_definitions").select("status").eq("kind", data.kind).maybeSingle();
    if (!prev) throw new Error(`registry '${data.kind}' not synced yet — run Sync manifest first`);
    if ((prev as any).status === "live") return { alreadyLive: true };
    const { error } = await supabaseAdmin
      .from("registry_definitions")
      .update({ status: "live", promoted_at: new Date().toISOString() })
      .eq("kind", data.kind);
    if (error) throw new Error(error.message);
    await adminEmitEvents([{
      name: "registry.promoted",
      pillar: "steward",
      cellKind: data.kind,
      payload: { from: (prev as any).status, to: "live", reason: data.reason },
    }], { actorUserId: context.userId });
    return { alreadyLive: false };
  });
