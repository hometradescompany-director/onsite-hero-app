// POST /api/public/v1/observations — a model reports what it saw.
//
// An observation is not a mutation. It lands on the Steward spine tagged with
// its source client; no registry row is created or changed.
import { createFileRoute } from "@tanstack/react-router";
import {
  optionalString, readJson, requireString, serveGateway,
} from "@/modules/gateway/lib/pipeline.server";

export const Route = createFileRoute("/api/public/v1/observations")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Record<string, unknown> = {};
        return serveGateway(
          request,
          async () => {
            body = await readJson(request);
            return { verb: "observe" as const, subjectKind: "observation" };
          },
          async (ctx) => {
            const summary = requireString(body, "summary", 2000);
            const subjectKind = optionalString(body, "subject_kind", 60);
            const subjectId = optionalString(body, "subject_id", 100);
            const confidenceRaw = Number(body["confidence"]);
            const confidence = Number.isFinite(confidenceRaw)
              ? Math.min(Math.max(confidenceRaw, 0), 1)
              : 0.5;

            const { data, error } = await (ctx.admin as any)
              .from("system_events")
              .insert({
                name: "gateway.observation.recorded",
                pillar: "intelligence",
                cell_kind: subjectKind,
                cell_id: subjectId,
                payload: {
                  summary,
                  confidence,
                  source: "gateway",
                  client_slug: ctx.client.slug,
                  request_id: ctx.requestId,
                },
                dedup_key: `gateway.observation:${ctx.requestId}`,
              })
              .select("id,occurred_at")
              .single();
            if (error) throw new Error(error.message);

            return {
              recorded: true,
              event_id: data.id,
              occurred_at: data.occurred_at,
              note: "Recorded as an observation on the Steward spine. No registry was modified.",
            };
          },
        );
      },
    },
  },
});
