// POST /api/public/v1/epistemic-score — run the middleware over one proposition.
//
// Reasoning beside Atlas, not mutation of Atlas: nothing is stored, nothing is
// emitted. The response is a scored doctrine candidate, never a truth claim.
import { createFileRoute } from "@tanstack/react-router";
import { readJson, serveGateway } from "@/modules/gateway/lib/pipeline.server";
import { scoreDoctrineCandidate } from "@/modules/epistemic-middleware";
import { propositionSchema } from "@/lib/epistemic-middleware.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

export const Route = createFileRoute("/api/public/v1/epistemic-score")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        let body: Record<string, unknown> = {};
        return serveGateway(
          request,
          async () => {
            body = await readJson(request);
            return { verb: "read" as const, subjectKind: "proposition" };
          },
          async () => {
            const parsed = propositionSchema.safeParse(body);
            if (!parsed.success) {
              throw new Error(`Invalid proposition: ${parsed.error.issues[0]?.message ?? "unknown"}`);
            }
            return {
              score: scoreDoctrineCandidate(parsed.data),
              contract:
                "Eligibility is not truth. Structural completion is not experiential maturity.",
            };
          },
        );
      },
    },
  },
});
