// Construction Modules — server functions.
// Fetches a module with its full nested option-group tree.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ModuleTree, OptionGroupNode, OptionNode } from "../engine/resolver";

export interface ModuleSummary {
  id: string;
  name: string;
  category: string | null;
  summary: string | null;
  default_price: number;
}

export const listConstructionModules = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any)
      .from("quote_modules")
      .select("id,name,category,summary,default_price")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(500);
    if (error) throw error;
    const modules: ModuleSummary[] = (data ?? []).map((r: any) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      summary: r.summary,
      default_price: r.default_price != null ? Number(r.default_price) : 0,
    }));
    return { modules };
  });

interface GetTreeInput {
  moduleId: string;
}

export const getConstructionModuleTree = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: GetTreeInput) => ({ moduleId: String(d.moduleId) }))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: mod, error: modErr } = await sb
      .from("quote_modules")
      .select("id,name,category,summary,default_price")
      .eq("id", data.moduleId)
      .maybeSingle();
    if (modErr) throw modErr;
    if (!mod) throw new Error("Module not found");

    const [groupsRes, optsRes] = await Promise.all([
      sb.from("module_option_groups")
        .select("id,name,help_text,kind,required,min_selections,max_selections,position,parent_option_id")
        .eq("quote_module_id", data.moduleId)
        .order("position", { ascending: true }),
      sb.from("module_options")
        .select("id,option_group_id,label,description,price_delta,hours_delta,is_default,position,assembly_id,warranty_tier_id")
        .eq("is_active", true)
        .order("position", { ascending: true }),
    ]);
    if (groupsRes.error) throw groupsRes.error;
    if (optsRes.error) throw optsRes.error;

    const allGroups: any[] = groupsRes.data ?? [];
    const groupIds = new Set(allGroups.map((g) => g.id));
    const options: any[] = (optsRes.data ?? []).filter((o: any) => groupIds.has(o.option_group_id));

    // Build option nodes indexed by group
    const optsByGroup = new Map<string, OptionNode[]>();
    for (const o of options) {
      const node: OptionNode = {
        id: o.id,
        label: o.label,
        description: o.description ?? null,
        price_delta: Number(o.price_delta ?? 0),
        hours_delta: Number(o.hours_delta ?? 0),
        is_default: !!o.is_default,
        position: o.position ?? 0,
        assembly_id: o.assembly_id ?? null,
        warranty_tier_id: o.warranty_tier_id ?? null,
        child_groups: [],
      };
      if (!optsByGroup.has(o.option_group_id)) optsByGroup.set(o.option_group_id, []);
      optsByGroup.get(o.option_group_id)!.push(node);
    }

    // Build groups with nesting: child groups attach to their parent option
    const groupNode = new Map<string, OptionGroupNode>();
    for (const g of allGroups) {
      groupNode.set(g.id, {
        id: g.id,
        name: g.name,
        help_text: g.help_text ?? null,
        kind: (g.kind === "multi" ? "multi" : "single"),
        required: !!g.required,
        min_selections: g.min_selections ?? 0,
        max_selections: g.max_selections ?? null,
        position: g.position ?? 0,
        options: optsByGroup.get(g.id) ?? [],
      });
    }

    const rootGroups: OptionGroupNode[] = [];
    for (const g of allGroups) {
      const node = groupNode.get(g.id)!;
      if (g.parent_option_id) {
        // find parent option across all groups
        for (const opts of optsByGroup.values()) {
          const parent = opts.find((o) => o.id === g.parent_option_id);
          if (parent) {
            parent.child_groups.push(node);
            break;
          }
        }
      } else {
        rootGroups.push(node);
      }
    }
    rootGroups.sort((a, b) => a.position - b.position);

    const tree: ModuleTree = {
      id: mod.id,
      name: mod.name,
      category: mod.category ?? null,
      summary: mod.summary ?? null,
      default_price: mod.default_price != null ? Number(mod.default_price) : 0,
      root_groups: rootGroups,
    };
    return { tree };
  });
