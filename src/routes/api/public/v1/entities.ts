// POST /api/public/v1/entities — register or resolve an external identity.
//
// Idempotent resolve-or-create keyed by (client, external_type, external_id).
// The same external identity always returns the same Atlas entity identity;
// re-pointing it is refused and left to human reconciliation.
//
// Capability required: `observe:entity_map` (Atlas verbs are read / observe /
// propose; `observe` is the least-privilege write verb at this gate).
import { createFileRoute } from "@tanstack/react-router";

import { EntityContractError, parseEntityRegistration } from "@/modules/entity-core/lib/external-map";
import { GatewayRefusal, readJson, serveGateway } from "@/modules/gateway/lib/pipeline.server";

export const Route = createFileRoute("/api/public/v1/entities")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let parsed: ReturnType<typeof parseEntityRegistration> | null = null;

        return serveGateway(
          request,
          async () => {
            const body = await readJson(request);
            try {
              parsed = parseEntityRegistration(body);
            } catch (error) {
              if (error instanceof EntityContractError) {
                throw new GatewayRefusal(
                  { reason: error.message, stage: error.privacy ? "privacy" : "input" },
                  error.status,
                );
              }
              throw error;
            }
            return { verb: "observe" as const, subjectKind: "entity_map" };
          },
          async (ctx) => {
            const { registerExternalEntity } = await import(
              "@/modules/entity-core/lib/external-map.server"
            );
            try {
              return await registerExternalEntity(ctx.admin, ctx.client.id, parsed!);
            } catch (error) {
              if (error instanceof EntityContractError) {
                throw new GatewayRefusal(
                  { reason: error.message, stage: error.privacy ? "privacy" : "subject" },
                  error.status,
                );
              }
              throw error;
            }
          },
        );
      },
    },
  },
});
