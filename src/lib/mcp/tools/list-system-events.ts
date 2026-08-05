import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_system_events",
  title: "List system events",
  description:
    "Read the Steward event spine — the append-only record of what has happened across the Hub. " +
    "Filter by event name (exact or prefix), pillar, the entity the event was emitted about, and a time window.",
  inputSchema: {
    name: z.string().trim().optional().describe("Filter by exact event name, e.g. quote.sent."),
    name_prefix: z.string().trim().optional().describe("Filter by event-name prefix, e.g. device. or quote."),
    pillar: z.string().trim().optional().describe("Filter by spine pillar, e.g. operations, intelligence, steward."),
    cell_kind: z.string().trim().optional().describe("Filter by the entity kind the event concerns, e.g. quote, device."),
    cell_id: z.string().trim().optional().describe("Filter by the entity id the event concerns."),
    since: z.string().trim().optional().describe("ISO timestamp — only events that occurred at or after this time."),
    until: z.string().trim().optional().describe("ISO timestamp — only events that occurred at or before this time."),
    order: z.enum(["newest", "oldest"]).optional().describe("Ordering by occurrence time (default newest)."),
    limit: z.number().int().min(1).max(200).optional().describe("Maximum rows to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const { name, name_prefix, pillar, cell_kind, cell_id, since, until, order, limit } = input;

    for (const [label, value] of [["since", since], ["until", until]] as const) {
      if (value && Number.isNaN(Date.parse(value))) return fail(`${label} must be an ISO timestamp`);
    }

    let query = supabaseForUser(ctx)
      .from("system_events")
      .select("*")
      .order("occurred_at", { ascending: order === "oldest" })
      .limit(limit ?? 25);

    if (name) query = query.eq("name", name);
    if (name_prefix) query = query.like("name", `${name_prefix}%`);
    if (pillar) query = query.eq("pillar", pillar);
    if (cell_kind) query = query.eq("cell_kind", cell_kind);
    if (cell_id) query = query.eq("cell_id", cell_id);
    if (since) query = query.gte("occurred_at", new Date(since).toISOString());
    if (until) query = query.lte("occurred_at", new Date(until).toISOString());

    const { data, error } = await query;
    return error ? fail(error.message) : ok(data ?? []);
  },
});
