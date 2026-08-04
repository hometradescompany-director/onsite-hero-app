// POST /api/public/v1/context — hand out a bounded context capsule.
//
// Never a database dump: a small, redacted, provenance-carrying package that
// answers the caller's stated intent.
import { createFileRoute } from "@tanstack/react-router";
import { buildCapsule, recordCapsule } from "@/modules/gateway/lib/capsule.server";
import {
  clampLimit, optionalString, readJson, requireString, serveGateway,
} from "@/modules/gateway/lib/pipeline.server";

export const Route = createFileRoute("/api/public/v1/context")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Record<string, unknown> = {};
        return serveGateway(
          request,
          async () => {
            body = await readJson(request);
            return { verb: "read" as const, subjectKind: requireString(body, "subject_kind", 60) };
          },
          async (ctx, meta) => {
            const capsule = await buildCapsule({
              admin: ctx.admin,
              subjectKind: meta.subjectKind,
              subjectId: optionalString(body, "subject_id", 100),
              intent: optionalString(body, "intent", 500),
              limit: clampLimit(body["limit"], 15, 40),
            });
            await recordCapsule(ctx.admin, ctx.client.id, ctx.requestId, capsule);
            return capsule;
          },
        );
      },
    },
  },
});
