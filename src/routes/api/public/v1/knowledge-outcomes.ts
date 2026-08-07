// POST /api/public/v1/knowledge-outcomes — a consumer reports what happened.
//
// Evidence, not a verdict. The row lands with promoted = false and no claim is
// modified. Only an opaque pseudonymous subject_ref crosses the boundary.
import { createFileRoute } from "@tanstack/react-router";

import { SUBJECT_REF_PATTERN } from "@/contracts/atlas-knowledge/v1";
import {
  GatewayRefusal, optionalString, readJson, requireString, serveGateway,
} from "@/modules/gateway/lib/pipeline.server";

const OUTCOMES = ["applied", "not_applied", "helped", "no_change", "unhelpful", "contradicted"];

export const Route = createFileRoute("/api/public/v1/knowledge-outcomes")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Record<string, unknown> = {};

        return serveGateway(
          request,
          async () => {
            body = await readJson(request);
            const domain = requireString(body, "domain", 60);
            return { verb: "observe" as const, subjectKind: `knowledge.${domain}` };
          },
          async (ctx) => {
            const claimId = requireString(body, "claim_id", 60);
            const subjectRef = requireString(body, "subject_ref", 128);
            if (!SUBJECT_REF_PATTERN.test(subjectRef)) {
              throw new GatewayRefusal(
                { reason: "subject_ref must be an opaque pseudonymous token (a-z, 0-9, _ : -, 8–128 chars)", stage: "privacy" },
                422,
              );
            }
            const outcome = requireString(body, "outcome", 40);
            if (!OUTCOMES.includes(outcome)) {
              throw new GatewayRefusal({ reason: `outcome must be one of: ${OUTCOMES.join(", ")}`, stage: "input" }, 400);
            }
            const confidenceRaw = Number(body["confidence"]);

            const { recordClaimObservation } = await import("@/modules/knowledge/lib/query.server");
            const result = await recordClaimObservation(ctx.admin, {
              claimId,
              subjectRef,
              clientSlug: ctx.client.slug,
              outcome,
              summary: optionalString(body, "summary", 2000) ?? undefined,
              confidence: Number.isFinite(confidenceRaw) ? confidenceRaw : 0.5,
            });

            return {
              ...result,
              promoted: false,
              note: "Recorded as evidence against the claim. Review state and confidence are unchanged; only human review can alter them.",
            };
          },
        );
      },
    },
  },
});
