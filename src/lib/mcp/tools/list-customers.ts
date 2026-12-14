import { defineTool } from "@lovable.dev/mcp-js";
import { safeIlikePattern } from "@/lib/postgrest-filter";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_customers",
  title: "List customers",
  description: "List customers in HTC Hub, optionally filtered by a name, email or phone search term.",
  inputSchema: {
    search: z.string().trim().optional().describe("Match against customer name, email or phone."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum rows to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ search, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let query = supabaseForUser(ctx)
      .from("customers")
      .select("id, name, email, phone, address, notes, created_at")
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(limit ?? 25);
    const term = safeIlikePattern(search);
    if (term) {
      query = query.or(`name.ilike.${term},email.ilike.${term},phone.ilike.${term}`);
    }
    const { data, error } = await query;
    return error ? fail(error.message) : ok(data ?? []);
  },
});
