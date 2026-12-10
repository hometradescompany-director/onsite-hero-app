import { defineTool } from "@lovable.dev/mcp-js";
import { safeIlikePattern } from "@/lib/postgrest-filter";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_registries",
  title: "List registries",
  description:
    "List Universal Registry Framework registries — kind, pillar, status, owning module, event prefix, duties and backing tables.",
  inputSchema: {
    pillar: z.string().trim().optional().describe("Spine pillar, e.g. operations, intelligence, communication, finance, steward."),
    status: z.string().trim().optional().describe("Lifecycle status, e.g. proposed, incubating, live, retired."),
    search: z.string().trim().optional().describe("Substring match on registry kind or name."),
    limit: z.number().int().min(1).max(200).optional().describe("Maximum rows to return (default 100)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ pillar, status, search, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let query = supabaseForUser(ctx)
      .from("registry_definitions")
      .select(
        "kind, name, pillar, status, description, owner_module, event_prefix, permission_keys, table_names, duties, promoted_at, created_at, updated_at",
      )
      .order("pillar", { ascending: true })
      .order("kind", { ascending: true })
      .limit(limit ?? 100);
    if (pillar) query = query.eq("pillar", pillar);
    if (status) query = query.eq("status", status);
    const term = safeIlikePattern(search);
    if (term) query = query.or(`kind.ilike.${term},name.ilike.${term}`);
    const { data, error } = await query;
    return error ? fail(error.message) : ok(data ?? []);
  },
});
