// GET /api/public/v1/events — read the Steward spine tail through the gate.
import { createFileRoute } from "@tanstack/react-router";
import { clampLimit, serveGateway } from "@/modules/gateway/lib/pipeline.server";

export const Route = createFileRoute("/api/public/v1/events")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        return serveGateway(request, { verb: "read", subjectKind: "event" }, async (ctx) => {
          const limit = clampLimit(url.searchParams.get("limit"), 25, 100);
          const name = url.searchParams.get("name");
          let query = (ctx.admin as any)
            .from("system_events")
            .select("id,name,pillar,cell_kind,cell_id,occurred_at")
            .order("occurred_at", { ascending: false })
            .limit(limit);
          if (name) query = query.ilike("name", `${name}%`);
          const { data, error } = await query;
          if (error) throw new Error(error.message);
          return { events: data ?? [], limit };
        });
      },
    },
  },
});
