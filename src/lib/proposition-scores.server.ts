// Proposition scoring history — persistence shape only.
//
// The evaluator stays pure. This file is the ledger beside it: what was
// scored, by whom, and what the middleware said at the time. A recorded score
// is a historical reading, never a truth claim, and is never re-scored on read.
import { z } from "zod";
import type { DoctrineCandidateScore, PropositionRecord } from "@/modules/epistemic-middleware";

export const PROPOSITION_SCORES_TABLE = "proposition_scores";

export const historyQuerySchema = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  verdict: z.enum(["held", "research", "eligible_for_review"]).optional(),
  propositionId: z.string().min(1).max(200).optional(),
});

export type HistoryQuery = z.input<typeof historyQuerySchema>;

export interface PropositionScoreHistoryRow {
  id: string;
  proposition_id: string;
  claim: string;
  verdict: string;
  confidence: number;
  maturity_band: string;
  evidence_weight: number;
  reached_stage: string;
  may_enter_doctrine: boolean;
  score: DoctrineCandidateScore;
  /** The exact input scored, when the run recorded it. Null for older rows. */
  proposition: PropositionRecord | null;
  created_at: string;
}

/**
 * A replay re-runs a stored payload. `scoreId` targets one recorded run;
 * `propositionId` targets the most recent run for that proposition. A caller
 * may supply `proposition` to replay a payload the ledger never stored.
 */
export const replayRequestSchema = z
  .object({
    scoreId: z.string().uuid().optional(),
    propositionId: z.string().min(1).max(200).optional(),
    /** Fold the recorded outcomes ledger in before re-scoring. Default true. */
    applyRecordedOutcomes: z.boolean().default(true),
    /** Record the replay as a new historical reading. Default false. */
    record: z.boolean().default(false),
  })
  .refine((v) => Boolean(v.scoreId || v.propositionId), {
    message: "Provide scoreId or propositionId",
  });

export type ReplayRequest = z.infer<typeof replayRequestSchema>;

export interface PropositionScoreHistoryEntry {
  id: string;
  propositionId: string;
  claim: string;
  verdict: string;
  confidence: number;
  maturity: {
    band: string;
    evidenceWeight: number;
  };
  reachedStage: string;
  mayEnterDoctrine: boolean;
  score: DoctrineCandidateScore;
  scoredAt: string;
}

/**
 * Columns written for every recorded scoring run. The proposition payload is
 * stored alongside the reading so a later replay can re-run the same input
 * rather than a reconstruction of it.
 */
export function scoreToRow(
  score: DoctrineCandidateScore,
  proposition?: PropositionRecord,
) {
  return {
    proposition: proposition ?? null,
    proposition_id: score.id,
    claim: score.claim,
    verdict: score.verdict,
    confidence: score.confidence,
    maturity_band: score.maturity.band,
    evidence_weight: score.maturity.evidenceWeight,
    reached_stage: score.pipeline.reachedStage,
    may_enter_doctrine: score.pipeline.mayEnterDoctrine,
    score,
  };
}

export function rowToEntry(row: PropositionScoreHistoryRow): PropositionScoreHistoryEntry {
  return {
    id: row.id,
    propositionId: row.proposition_id,
    claim: row.claim,
    verdict: row.verdict,
    confidence: Number(row.confidence),
    maturity: { band: row.maturity_band, evidenceWeight: row.evidence_weight },
    reachedStage: row.reached_stage,
    mayEnterDoctrine: row.may_enter_doctrine,
    score: row.score,
    scoredAt: row.created_at,
  };
}

/** Counts by verdict and maturity band across the returned window. */
export function summarise(entries: PropositionScoreHistoryEntry[]) {
  const tally = (keys: string[]) =>
    keys.reduce<Record<string, number>>((acc, k) => ({ ...acc, [k]: (acc[k] ?? 0) + 1 }), {});
  return {
    total: entries.length,
    byVerdict: tally(entries.map((e) => e.verdict)),
    byMaturityBand: tally(entries.map((e) => e.maturity.band)),
    latestScoredAt: entries[0]?.scoredAt ?? null,
  };
}
