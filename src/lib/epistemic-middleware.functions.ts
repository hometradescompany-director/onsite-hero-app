// Scoring transports — thin wrappers over the pure epistemic middleware,
// plus the history ledger beside it. Scoring itself remains pure; recording is
// a separate, explicit act.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { scoreDoctrineCandidate } from "@/modules/epistemic-middleware";
import { propositionSchema } from "./epistemic-middleware.server";
import {
  PROPOSITION_SCORES_TABLE,
  historyQuerySchema,
  rowToEntry,
  scoreToRow,
  summarise,
  type HistoryQuery,
  type PropositionScoreHistoryRow,
} from "./proposition-scores.server";

export const scoreProposition = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => propositionSchema.parse(data))
  .handler(async ({ data }) => scoreDoctrineCandidate(data));

/** Score and record the run against the signed-in steward's history. */
export const scoreAndRecordProposition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => propositionSchema.parse(data))
  .handler(async ({ data, context }) => {
    const score = scoreDoctrineCandidate(data);
    const { error } = await (context.supabase as any)
      .from(PROPOSITION_SCORES_TABLE)
      .insert({ ...scoreToRow(score), user_id: context.userId });
    if (error) throw new Error(error.message);
    return score;
  });

/** Recent scoring history for the signed-in steward, newest first. */
export const listPropositionScoreHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => historyQuerySchema.parse(data ?? {}))
  .handler(async ({ data, context }) => {
    let query = (context.supabase as any)
      .from(PROPOSITION_SCORES_TABLE)
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(data.limit);

    if (data.verdict) query = query.eq("verdict", data.verdict);
    if (data.propositionId) query = query.eq("proposition_id", data.propositionId);

    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);

    const entries = ((rows ?? []) as PropositionScoreHistoryRow[]).map(rowToEntry);
    return {
      entries,
      summary: summarise(entries),
      contract:
        "A recorded score is a historical reading, not a truth claim. Nothing here is re-scored on read.",
    };
  });

export type { HistoryQuery };
