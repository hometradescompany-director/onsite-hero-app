// POST /api/public/v1/epistemic-outcomes — submit a real outcome.
// GET  /api/public/v1/epistemic-outcomes — read the outcomes ledger back.
//
// An outcome is an observation about what reality did to a proposition. It is
// appended, never edited, and it feeds the next scoring run — it does not
// retroactively change any score already recorded.
import { createFileRoute } from "@tanstack/react-router";
import { readJson, serveGateway } from "@/modules/gateway/lib/pipeline.server";
import { tallyOutcomes } from "@/modules/epistemic-middleware";
import {
  PROPOSITION_OUTCOMES_TABLE,
  outcomeQuerySchema,
  outcomeSubmissionSchema,
  rowToOutcome,
  submissionToRow,
  type PropositionOutcomeRow,
} from "@/lib/proposition-outcomes.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

const CONTRACT =
  "An outcome is a record of what reality did, not a truth claim. Outcomes are append-only and improve future scoring runs; recorded scores are never re-written.";

export const Route = createFileRoute("/api/public/v1/epistemic-outcomes")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),

      POST: async ({ request }) => {
        let body: Record<string, unknown> = {};
        return serveGateway(
          request,
          async () => {
            body = await readJson(request);
            return { verb: "observe" as const, subjectKind: "proposition_outcome" };
          },
          async (ctx) => {
            const parsed = outcomeSubmissionSchema.safeParse({
              propositionId: body["proposition_id"] ?? body["propositionId"],
              kind: body["kind"],
              notes: body["notes"] ?? undefined,
              occurredAt: body["occurred_at"] ?? body["occurredAt"] ?? undefined,
              metadata: body["metadata"] ?? undefined,
            });
            if (!parsed.success) {
              throw new Error(`Invalid outcome: ${parsed.error.issues[0]?.message ?? "unknown"}`);
            }

            const { data, error } = await (ctx.admin as any)
              .from(PROPOSITION_OUTCOMES_TABLE)
              .insert({ ...submissionToRow(parsed.data), gateway_client_id: ctx.client.id })
              .select("*")
              .single();
            if (error) throw new Error(error.message);

            return {
              recorded: true,
              outcome: rowToOutcome(data as PropositionOutcomeRow),
              contract: CONTRACT,
            };
          },
        );
      },

      GET: async ({ request }) => {
        const url = new URL(request.url);
        return serveGateway(
          request,
          { verb: "read" as const, subjectKind: "proposition_outcome" },
          async (ctx) => {
            const parsed = outcomeQuerySchema.safeParse({
              propositionId: url.searchParams.get("proposition_id") ?? undefined,
              kind: url.searchParams.get("kind") ?? undefined,
              limit: url.searchParams.get("limit")
                ? Number(url.searchParams.get("limit"))
                : undefined,
            });
            if (!parsed.success) {
              throw new Error(`Invalid query: ${parsed.error.issues[0]?.message ?? "unknown"}`);
            }

            let query = (ctx.admin as any)
              .from(PROPOSITION_OUTCOMES_TABLE)
              .select("*")
              .eq("gateway_client_id", ctx.client.id)
              .order("occurred_at", { ascending: false })
              .limit(parsed.data.limit);
            if (parsed.data.propositionId)
              query = query.eq("proposition_id", parsed.data.propositionId);
            if (parsed.data.kind) query = query.eq("kind", parsed.data.kind);

            const { data: rows, error } = await query;
            if (error) throw new Error(error.message);

            const outcomes = ((rows ?? []) as PropositionOutcomeRow[]).map(rowToOutcome);
            return {
              outcomes,
              tally: tallyOutcomes(outcomes),
              contract: CONTRACT,
            };
          },
        );
      },
    },
  },
});
