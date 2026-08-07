// POST /api/public/v1/knowledge — read governed knowledge through the gateway.
//
// Deny-by-default: the caller needs an active `read:knowledge.<domain>`
// capability. Nothing here writes, promotes or scores. Absence of knowledge is
// reported as a reason, never as an empty success.
import { createFileRoute } from "@tanstack/react-router";

import { KnowledgeContractError, parseKnowledgeRequest } from "@/contracts/atlas-knowledge/v1";
import { GatewayRefusal, readJson, serveGateway } from "@/modules/gateway/lib/pipeline.server";

export const Route = createFileRoute("/api/public/v1/knowledge")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let parsed: ReturnType<typeof parseKnowledgeRequest> | null = null;

        return serveGateway(
          request,
          async () => {
            const body = await readJson(request);
            try {
              parsed = parseKnowledgeRequest(body);
            } catch (error) {
              if (error instanceof KnowledgeContractError) {
                throw new GatewayRefusal(
                  { reason: error.message, stage: error.status === 422 ? "privacy" : "input" },
                  error.status,
                );
              }
              throw error;
            }
            return { verb: "read" as const, subjectKind: `knowledge.${parsed.domain}` };
          },
          async (ctx) => {
            const { queryKnowledge } = await import("@/modules/knowledge/lib/query.server");
            return queryKnowledge(ctx.admin, parsed!);
          },
        );
      },
    },
  },
});
