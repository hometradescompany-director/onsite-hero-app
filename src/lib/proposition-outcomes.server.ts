// Proposition outcomes ledger — persistence shape only.
//
// Append-only by design: an outcome is a record of what reality did, and
// nothing here edits or deletes one. Scoring reads this ledger; it never
// writes back into it.
import { z } from "zod";
import { OUTCOME_KINDS, type PropositionOutcome } from "@/modules/epistemic-middleware";

export const PROPOSITION_OUTCOMES_TABLE = "proposition_outcomes";

export const outcomeSubmissionSchema = z.object({
  propositionId: z.string().min(1).max(200),
  kind: z.enum(OUTCOME_KINDS as unknown as [string, ...string[]]),
  notes: z.string().min(1).max(2000).optional(),
  occurredAt: z.string().datetime().optional(),
  metadata: z.record(z.string(), z.string().max(500)).optional(),
});

export type OutcomeSubmission = z.infer<typeof outcomeSubmissionSchema>;

export const outcomeQuerySchema = z.object({
  propositionId: z.string().min(1).max(200).optional(),
  kind: z.enum(OUTCOME_KINDS as unknown as [string, ...string[]]).optional(),
  limit: z.number().int().min(1).max(200).default(50),
});

export interface PropositionOutcomeRow {
  id: string;
  proposition_id: string;
  kind: string;
  notes: string | null;
  occurred_at: string;
  metadata: Record<string, string>;
  created_at: string;
}

export interface PropositionOutcomeEntry extends PropositionOutcome {
  id: string;
  metadata: Record<string, string>;
  recordedAt: string;
}

export function submissionToRow(input: OutcomeSubmission) {
  return {
    proposition_id: input.propositionId,
    kind: input.kind,
    notes: input.notes ?? null,
    occurred_at: input.occurredAt ?? new Date().toISOString(),
    metadata: input.metadata ?? {},
  };
}

export function rowToOutcome(row: PropositionOutcomeRow): PropositionOutcomeEntry {
  return {
    id: row.id,
    propositionId: row.proposition_id,
    kind: row.kind as PropositionOutcomeEntry["kind"],
    notes: row.notes,
    occurredAt: row.occurred_at,
    metadata: row.metadata ?? {},
    recordedAt: row.created_at,
  };
}
