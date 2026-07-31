import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_quotes",
  title: "List quotes",
  description: "List quotes with totals and status, optionally filtered by status or customer.",
  inputSchema: {
    status: z.string().trim().optional().describe("Quote status, e.g. draft, sent, accepted, declined."),
    customer_id: z.string().uuid().optional().describe("Only quotes for this customer."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum rows to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ status, customer_id, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let query = supabaseForUser(ctx)
      .from("quotes")
      .select("id, number, title, status, subtotal, tax, total, deposit_amount, customer_id, property_id, sent_at, accepted_at, valid_until, created_at")
      .order("created_at", { ascending: false })
      .limit(limit ?? 25);
    if (status) query = query.eq("status", status as never);
    if (customer_id) query = query.eq("customer_id", customer_id);
    const { data, error } = await query;
    return error ? fail(error.message) : ok(data ?? []);
  },
});
