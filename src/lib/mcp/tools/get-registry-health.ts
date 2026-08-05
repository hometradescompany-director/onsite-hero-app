import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "get_registry_health",
  title: "Get registry health",
  description:
    "Read registry health telemetry: event counts, last event instant, provenance and subscription counts per registry kind.",
  inputSchema: {
    kind: z.string().trim().optional().describe("Only this registry kind, e.g. property, device, quote."),
    pillar: z.string().trim().optional().describe("Only registries in this spine pillar."),
    silent_only: z.boolean().optional().describe("Only registries that have never emitted an event."),
    limit: z.number().int().min(1).max(200).optional().describe("Maximum rows to return (default 100)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ kind, pillar, silent_only, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let query = supabaseForUser(ctx)
      .from("registry_health")
      .select("kind, pillar, status, event_prefix, event_count, last_event_at, provenance_count, subscription_count")
      .limit(limit ?? 100);
    if (kind) query = query.eq("kind", kind);
    if (pillar) query = query.eq("pillar", pillar);
    if (silent_only) query = query.is("last_event_at", null);
    const { data, error } = await query;
    if (error) return fail(error.message);
    const rows = data ?? [];
    return ok({
      capturedAt: new Date().toISOString(),
      registries: rows,
      totals: {
        registries: rows.length,
        silent: rows.filter((r) => !r.last_event_at).length,
        events: rows.reduce((sum, r) => sum + (r.event_count ?? 0), 0),
      },
    });
  },
});
