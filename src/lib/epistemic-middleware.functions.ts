// Scoring transports — thin wrappers over the pure epistemic middleware,
// plus the history ledger beside it. Scoring itself remains pure; recording is
// a separate, explicit act.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  applyOutcomes,
  compareScores,
  scoreDoctrineCandidate,
  tallyOutcomes,
} from "@/modules/epistemic-middleware";
import { propositionSchema } from "./epistemic-middleware.server";
import {
  PROPOSITION_SCORES_TABLE,
  historyQuerySchema,
  replayRequestSchema,
  rowToEntry,
  scoreToRow,
  summarise,
  type HistoryQuery,
  type PropositionScoreHistoryRow,
} from "./proposition-scores.server";
import {
  PROPOSITION_OUTCOMES_TABLE,
  outcomeQuerySchema,
  outcomeSubmissionSchema,
  rowToOutcome,
  submissionToRow,
  type PropositionOutcomeRow,
} from "./proposition-outcomes.server";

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
      .insert({ ...scoreToRow(score, data), user_id: context.userId });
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

/** Submit a real outcome for a proposition. Append-only. */
export const submitPropositionOutcome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => outcomeSubmissionSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await (context.supabase as any)
      .from(PROPOSITION_OUTCOMES_TABLE)
      .insert({ ...submissionToRow(data), user_id: context.userId })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return rowToOutcome(row as PropositionOutcomeRow);
  });

/** The steward's own outcomes ledger, newest reality first. */
export const listPropositionOutcomes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => outcomeQuerySchema.parse(data ?? {}))
  .handler(async ({ data, context }) => {
    let query = (context.supabase as any)
      .from(PROPOSITION_OUTCOMES_TABLE)
      .select("*")
      .eq("user_id", context.userId)
      .order("occurred_at", { ascending: false })
      .limit(data.limit);
    if (data.propositionId) query = query.eq("proposition_id", data.propositionId);
    if (data.kind) query = query.eq("kind", data.kind);

    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);

    const outcomes = ((rows ?? []) as PropositionOutcomeRow[]).map(rowToOutcome);
    return { outcomes, tally: tallyOutcomes(outcomes) };
  });

/**
 * Score a proposition against its recorded outcomes, then record the run.
 * The ledger is folded in first, so the verdict reflects what reality did
 * rather than what the caller remembered to type.
 */
export const scoreWithRecordedOutcomes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => propositionSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await (context.supabase as any)
      .from(PROPOSITION_OUTCOMES_TABLE)
      .select("*")
      .eq("user_id", context.userId)
      .eq("proposition_id", data.id)
      .order("occurred_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);

    const outcomes = ((rows ?? []) as PropositionOutcomeRow[]).map(rowToOutcome);
    const enriched = applyOutcomes(data, outcomes);
    const score = scoreDoctrineCandidate(enriched);

    const { error: insertError } = await (context.supabase as any)
      .from(PROPOSITION_SCORES_TABLE)
      .insert({ ...scoreToRow(score, data), user_id: context.userId });
    if (insertError) throw new Error(insertError.message);

    return { score, outcomesApplied: outcomes.length, tally: tallyOutcomes(outcomes) };
  });

/**
 * Replay a prior scoring run: re-run the middleware over the stored payload
 * (optionally folding in outcomes recorded since) and return the new reading
 * beside the old one. The earlier reading is never rewritten.
 */
export const replayPropositionScore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => replayRequestSchema.parse(data ?? {}))
  .handler(async ({ data, context }) => {
    let query = (context.supabase as any)
      .from(PROPOSITION_SCORES_TABLE)
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(1);
    if (data.scoreId) query = query.eq("id", data.scoreId);
    if (data.propositionId) query = query.eq("proposition_id", data.propositionId);

    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);
    const priorRow = ((rows ?? []) as PropositionScoreHistoryRow[])[0];
    if (!priorRow) throw new Error("No prior scoring run found for this request");
    if (!priorRow.proposition) {
      throw new Error("The prior run did not store its proposition payload and cannot be replayed.");
    }

    const payload = propositionSchema.parse(priorRow.proposition);

    let outcomes: ReturnType<typeof rowToOutcome>[] = [];
    if (data.applyRecordedOutcomes) {
      const { data: outcomeRows, error: outcomeError } = await (context.supabase as any)
        .from(PROPOSITION_OUTCOMES_TABLE)
        .select("*")
        .eq("user_id", context.userId)
        .eq("proposition_id", payload.id)
        .order("occurred_at", { ascending: false })
        .limit(200);
      if (outcomeError) throw new Error(outcomeError.message);
      outcomes = ((outcomeRows ?? []) as PropositionOutcomeRow[]).map(rowToOutcome);
    }

    const replayed = data.applyRecordedOutcomes ? applyOutcomes(payload, outcomes) : payload;
    const score = scoreDoctrineCandidate(replayed);

    let recordedScoreId: string | null = null;
    if (data.record) {
      const { data: inserted, error: insertError } = await (context.supabase as any)
        .from(PROPOSITION_SCORES_TABLE)
        .insert({ ...scoreToRow(score, replayed), user_id: context.userId })
        .select("id")
        .single();
      if (insertError) throw new Error(insertError.message);
      recordedScoreId = (inserted as { id: string }).id;
    }

    return {
      previous: rowToEntry(priorRow),
      replay: {
        score,
        proposition: replayed,
        outcomesApplied: data.applyRecordedOutcomes,
        outcomeTally: tallyOutcomes(outcomes),
        recordedScoreId,
      },
      comparison: compareScores(priorRow.score, score),
      contract:
        "A replay re-reads a stored payload; it never edits the earlier reading. Movement between readings is not truth.",
    };
  });
