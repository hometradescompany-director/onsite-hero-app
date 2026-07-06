// Registry — manifest server functions.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import { REGISTRY_MANIFEST, getRegistry as getFromManifest } from "../manifest";
import type { RegistryDefinition } from "../types";

async function requireAdmin(supabase: any, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (isAdmin) return;
  const { data: isOwner } = await supabase.rpc("has_role", { _user_id: userId, _role: "owner" });
  if (!isOwner) throw new Error("Forbidden: admin or owner role required");
}

export const listRegistries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    return { registries: REGISTRY_MANIFEST as ReadonlyArray<RegistryDefinition> };
  });

export const getRegistryDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { kind: string }) => ({ kind: String(i?.kind ?? "") }))
  .handler(async ({ data, context }) => {
    const def = getFromManifest(data.kind);
    if (!def) throw new Error(`Unknown registry '${data.kind}'`);
    const { data: dbRow } = await context.supabase
      .from("registry_definitions").select("*").eq("kind", data.kind).maybeSingle();
    return { definition: def, runtime: dbRow ?? null };
  });

/**
 * Idempotent upsert of the TS manifest into registry_definitions.
 * Never deletes — deprecation is a status flag.
 */
export const syncRegistryManifest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const existing = await supabaseAdmin.from("registry_definitions").select("kind,status,promoted_at");
    const existingMap = new Map((existing.data ?? []).map((r: any) => [r.kind, r]));

    const rows = REGISTRY_MANIFEST.map((r) => ({
      kind: r.kind, name: r.name, pillar: r.pillar, status: r.status,
      description: r.description, owner_module: r.ownerModule,
      event_prefix: r.eventPrefix ?? null,
      table_names: r.tableNames, permission_keys: r.permissionKeys,
      duties: r.duties as any,
      promoted_at: (existingMap.get(r.kind) as any)?.promoted_at
        ?? (r.status === "contract" || r.status === "live" ? new Date().toISOString() : null),
    }));

    const { error } = await supabaseAdmin.from("registry_definitions").upsert(rows, { onConflict: "kind" });
    if (error) throw new Error(error.message);

    const events: Parameters<typeof adminEmitEvents>[0] = [];
    for (const r of REGISTRY_MANIFEST) {
      const prev = existingMap.get(r.kind) as any;
      if (!prev) {
        events.push({ name: "registry.defined", pillar: "steward", cellKind: r.kind, payload: { status: r.status } });
      } else if (prev.status !== r.status) {
        events.push({ name: "registry.promoted", pillar: "steward", cellKind: r.kind, payload: { from: prev.status, to: r.status } });
      }
    }
    if (events.length) await adminEmitEvents(events, { actorUserId: context.userId });

    return { synced: rows.length, changes: events.length };
  });
