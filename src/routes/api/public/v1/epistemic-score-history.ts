// GET /api/public/v1/epistemic-score-history — recent scoring runs recorded by
// the calling gateway client.
//
// Read-only. Returns historical readings exactly as they were scored; nothing
// is re-evaluated on read, so history cannot drift from what was said at the time.
import { createFileRoute } from "@tanstack/react-router";
import { serveGateway } from "@/modules/gateway/lib/pipeline.server";
import {
  PROPOSITION_SCORES_TABLE,
  historyQuerySchema,
  rowToEntry,
  summarise,
  type PropositionScoreHistoryRow,
} from "@/lib/proposition-scores.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

export const Route = createFileRoute("/api/public/v1/epistemic-score-history")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        return serveGateway(
          request,
          { verb: "read" as const, subjectKind: "proposition" },
          async (ctx) => {
            const parsed = historyQuerySchema.safeParse({
              limit: url.searchParams.get("limit")
                ? Number(url.searchParams.get("limit"))
                : undefined,
              verdict: url.searchParams.get("verdict") ?? undefined,
              propositionId: url.searchParams.get("proposition_id") ?? undefined,
            });
            if (!parsed.success) {
              throw new Error(`Invalid query: ${parsed.error.issues[0]?.message ?? "unknown"}`);
            }

            let query = (ctx.admin as any)
              .from(PROPOSITION_SCORES_TABLE)
              .select("*")
              .eq("gateway_client_id", ctx.client.id)
              .order("created_at", { ascending: false })
              .limit(parsed.data.limit);
            if (parsed.data.verdict) query = query.eq("verdict", parsed.data.verdict);
            if (parsed.data.propositionId)
              query = query.eq("proposition_id", parsed.data.propositionId);

            const { data: rows, error } = await query;
            if (error) throw new Error(error.message);

            const entries = ((rows ?? []) as PropositionScoreHistoryRow[]).map(rowToEntry);
            return {
              entries,
              summary: summarise(entries),
              contract:
                "A recorded score is a historical reading, not a truth claim. Nothing here is re-scored on read.",
            };
          },
        );
      },
    },
  },
});
