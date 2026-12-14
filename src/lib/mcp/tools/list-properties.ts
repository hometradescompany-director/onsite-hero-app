import { defineTool } from "@lovable.dev/mcp-js";
import { safeIlikePattern } from "@/lib/postgrest-filter";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_properties",
  title: "List properties",
  description: "List properties (sites) known to HTC Hub, optionally filtered by an address search term.",
  inputSchema: {
    search: z.string().trim().optional().describe("Match against address line, suburb or postcode."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum rows to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ search, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let query = supabaseForUser(ctx)
      .from("properties")
      .select("id, address_line1, address_line2, suburb, state, postcode, property_type, roof_type, wall_type, storeys, construction_year, notes, created_at")
      .order("created_at", { ascending: false })
      .limit(limit ?? 25);
    const term = safeIlikePattern(search);
    if (term) {
      query = query.or(`address_line1.ilike.${term},suburb.ilike.${term},postcode.ilike.${term}`);
    }
    const { data, error } = await query;
    return error ? fail(error.message) : ok(data ?? []);
  },
});
