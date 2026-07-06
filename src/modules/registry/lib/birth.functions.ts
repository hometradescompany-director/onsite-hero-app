// Registry — birth a new registry (contract-status). Never creates tables.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import type { Pillar } from "@/modules/steward/types";

const PILLARS: Pillar[] = ["operations","intelligence","communications","strategy","steward"];

export const birthRegistry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { kind: string; name: string; pillar: string; description: string; owner_module?: string; event_prefix?: string }) => {
    const kind = String(i?.kind ?? "").trim();
    const name = String(i?.name ?? "").trim();
    const pillar = String(i?.pillar ?? "").trim();
    const description = String(i?.description ?? "").trim();
    if (!/^[a-z][a-z0-9_]*$/.test(kind)) throw new Error("kind must be snake_case (a-z0-9_)");
    if (!name) throw new Error("name required");
    if (!PILLARS.includes(pillar as Pillar)) throw new Error(`pillar must be one of ${PILLARS.join(",")}`);
    if (!description) throw new Error("description required");
    return { kind, name, pillar: pillar as Pillar, description,
      owner_module: i.owner_module?.trim() || "unassigned",
      event_prefix: i.event_prefix?.trim() || `${kind}.` };
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const { data: isOwner } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" });
    if (!isAdmin && !isOwner) throw new Error("Forbidden: admin or owner required");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const stubDuties = {
      identity: "planned", history: "planned", provenance: "planned",
      relationships: [], emits: [], subscribes: [], audit: "planned",
    };
    const { data: row, error } = await supabaseAdmin.from("registry_definitions").upsert({
      kind: data.kind, name: data.name, pillar: data.pillar, status: "contract",
      description: data.description, owner_module: data.owner_module,
      event_prefix: data.event_prefix, table_names: [], permission_keys: [],
      duties: stubDuties as any, promoted_at: new Date().toISOString(),
    }, { onConflict: "kind" }).select("*").single();
    if (error) throw new Error(error.message);
    await adminEmitEvents([{
      name: "registry.defined", pillar: "steward", cellKind: data.kind,
      payload: { name: data.name, pillar: data.pillar, description: data.description },
    }], { actorUserId: context.userId });
    return { row };
  });
