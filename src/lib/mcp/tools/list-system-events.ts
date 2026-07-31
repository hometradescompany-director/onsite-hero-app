import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_system_events",
  title: "List system events",
  description: "Read the Steward event spine — the append-only record of what has happened across the Hub.",
  inputSchema: {
    name: z.string().trim().optional().describe("Filter by event name, e.g. quote.sent."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum rows to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ name, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let query = supabaseForUser(ctx)
      .from("system_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit ?? 25);
    if (name) query = query.eq("name", name);
    const { data, error } = await query;
    return error ? fail(error.message) : ok(data ?? []);
  },
});
