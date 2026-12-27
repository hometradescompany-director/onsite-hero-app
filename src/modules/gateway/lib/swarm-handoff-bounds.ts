// Bounds on what an operator may hand to Swarm (atlas-swarm-handoff/v1).
//
// Pure policy, no I/O. The request never chooses its own vocabulary: the work
// kind comes from a code-fixed list and parameters are a small flat set of
// primitives, so nothing the owner has not bounded can leave the workspace.
// Adding a work kind is a code change, reviewed like any other authority change.
import { z } from "zod";
import { SUBJECT_REF_PATTERN } from "./event-ingest";

/** The only work Atlas may ask Swarm to consider. */
export const SWARM_HANDOFF_WORK_KINDS = ["residence.prepare"] as const;
export type SwarmHandoffWorkKind = (typeof SWARM_HANDOFF_WORK_KINDS)[number];

export const MAX_HANDOFF_PARAMETERS = 12;
export const MAX_HANDOFF_PARAMETER_TEXT = 200;
const PARAMETER_KEY_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;

const parameterValue = z.union([
  z.string().max(MAX_HANDOFF_PARAMETER_TEXT),
  z.number().finite(),
  z.boolean(),
]);

export const SwarmHandoffInputSchema = z.strictObject({
  work_kind: z.enum(SWARM_HANDOFF_WORK_KINDS),
  subject_ref: z.string().regex(SUBJECT_REF_PATTERN, "subject_ref must be an opaque reference"),
  parameters: z
    .record(z.string().regex(PARAMETER_KEY_PATTERN, "parameter names must be short lowercase identifiers"), parameterValue)
    .refine((p) => Object.keys(p).length <= MAX_HANDOFF_PARAMETERS, `at most ${MAX_HANDOFF_PARAMETERS} parameters`)
    .optional(),
});

export type SwarmHandoffInput = z.infer<typeof SwarmHandoffInputSchema>;

/** Throws on anything outside the bounds; returns only the bounded fields. */
export function parseSwarmHandoffInput(raw: unknown): SwarmHandoffInput {
  return SwarmHandoffInputSchema.parse(raw);
}

/**
 * A subject may leave Atlas only when it is an identity Atlas has already
 * registered and enabled. A failed lookup is a refusal, never a pass.
 */
export function isRegisteredHandoffSubject(
  rows: ReadonlyArray<{ enabled?: unknown }> | null | undefined,
  error: unknown,
): boolean {
  if (error || !Array.isArray(rows)) return false;
  return rows.some((row) => row?.enabled === true);
}
