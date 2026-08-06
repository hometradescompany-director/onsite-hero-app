// POST /api/public/v1/epistemic-replay — re-run the middleware over a prior
// proposition payload and return the new reading beside the old one.
//
// A replay never edits history. The earlier reading stands as it was said; the
// replayed reading stands beside it, and the comparison reports movement only.
// Movement is not truth.
import { createFileRoute } from "@tanstack/react-router";
import { readJson, serveGateway } from "@/modules/gateway/lib/pipeline.server";
import {
  applyOutcomes,
  compareScores,
  scoreDoctrineCandidate,
  tallyOutcomes,
} from "@/modules/epistemic-middleware";
import { propositionSchema } from "@/lib/epistemic-middleware.server";
import {
  PROPOSITION_SCORES_TABLE,
  replayRequestSchema,
  rowToEntry,
  scoreToRow,
  type PropositionScoreHistoryRow,
} from "@/lib/proposition-scores.server";
import {
  PROPOSITION_OUTCOMES_TABLE,
  rowToOutcome,
  type PropositionOutcomeRow,
} from "@/lib/proposition-outcomes.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

export const Route = createFileRoute("/api/public/v1/epistemic-replay")({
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
          async (ctx) => {
            const parsed = replayRequestSchema.safeParse({
              scoreId: body["score_id"] ?? body["scoreId"] ?? undefined,
              propositionId: body["proposition_id"] ?? body["propositionId"] ?? undefined,
              applyRecordedOutcomes:
                body["apply_recorded_outcomes"] ?? body["applyRecordedOutcomes"] ?? undefined,
              record: body["record"] ?? undefined,
            });
            if (!parsed.success) {
              throw new Error(`Invalid replay request: ${parsed.error.issues[0]?.message ?? "unknown"}`);
            }
            const req = parsed.data;

            // Locate the prior reading, scoped to the calling client.
            let query = (ctx.admin as any)
              .from(PROPOSITION_SCORES_TABLE)
              .select("*")
              .eq("gateway_client_id", ctx.client.id)
              .order("created_at", { ascending: false })
              .limit(1);
            if (req.scoreId) query = query.eq("id", req.scoreId);
            if (req.propositionId) query = query.eq("proposition_id", req.propositionId);

            const { data: rows, error } = await query;
            if (error) throw new Error(error.message);
            const priorRow = (rows ?? [])[0] as PropositionScoreHistoryRow | undefined;
            if (!priorRow) throw new Error("No prior scoring run found for this request");

            // An overriding payload may be supplied for rows recorded before
            // payloads were stored; otherwise the stored input is replayed verbatim.
            const overrideRaw = body["proposition"];
            const source = overrideRaw ?? priorRow.proposition;
            if (!source) {
              throw new Error(
                "The prior run did not store its proposition payload. Supply `proposition` to replay it.",
              );
            }
            const payload = propositionSchema.safeParse(source);
            if (!payload.success) {
              throw new Error(`Invalid proposition: ${payload.error.issues[0]?.message ?? "unknown"}`);
            }

            let outcomes: ReturnType<typeof rowToOutcome>[] = [];
            if (req.applyRecordedOutcomes) {
              const { data: outcomeRows, error: outcomeError } = await (ctx.admin as any)
                .from(PROPOSITION_OUTCOMES_TABLE)
                .select("*")
                .eq("gateway_client_id", ctx.client.id)
                .eq("proposition_id", payload.data.id)
                .order("occurred_at", { ascending: false })
                .limit(200);
              if (outcomeError) throw new Error(outcomeError.message);
              outcomes = ((outcomeRows ?? []) as PropositionOutcomeRow[]).map(rowToOutcome);
            }

            const replayed = req.applyRecordedOutcomes
              ? applyOutcomes(payload.data, outcomes)
              : payload.data;
            const score = scoreDoctrineCandidate(replayed);
            const comparison = compareScores(priorRow.score, score);

            let recordedId: string | null = null;
            if (req.record) {
              const { data: inserted, error: insertError } = await (ctx.admin as any)
                .from(PROPOSITION_SCORES_TABLE)
                .insert({
                  ...scoreToRow(score, replayed),
                  gateway_client_id: ctx.client.id,
                })
                .select("id")
                .single();
              if (insertError) throw new Error(insertError.message);
              recordedId = (inserted as { id: string }).id;
            }

            return {
              previous: rowToEntry(priorRow),
              replay: {
                score,
                proposition: replayed,
                outcomesApplied: req.applyRecordedOutcomes,
                outcomeTally: tallyOutcomes(outcomes),
                recordedScoreId: recordedId,
              },
              comparison,
              contract:
                "A replay re-reads a stored payload; it never edits the earlier reading. Movement between readings is not truth.",
            };
          },
        );
      },
    },
  },
});
