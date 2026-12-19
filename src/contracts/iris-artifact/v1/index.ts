import { z } from "zod";

/** Iris structured artifacts: display-only cards. Parsing never grants authority. */
export const EvidenceReceiptSchema = z.object({
  kind: z.literal("evidence_receipt"),
  title: z.string().min(1).max(120),
  source: z.string().min(1).max(120),
  status: z.enum(["verified", "simulated", "unverified", "unknown"]),
  facts: z.array(z.object({ label: z.string().min(1).max(60), value: z.string().max(120) })).max(12),
});

export const ActionProposalSchema = z.object({
  kind: z.literal("action_proposal"),
  title: z.string().min(1).max(120),
  scope: z.string().min(1).max(120),
  /** No approval queue exists yet, so every proposal is inert. */
  approval: z.literal("unavailable"),
});

export const IrisArtifactSchema = z.discriminatedUnion("kind", [EvidenceReceiptSchema, ActionProposalSchema]);
export type IrisArtifact = z.infer<typeof IrisArtifactSchema>;
export type EvidenceReceipt = z.infer<typeof EvidenceReceiptSchema>;

/** Unknown or malformed payloads return null so the UI shows nothing rather than guessing. */
export function parseIrisArtifact(value: unknown): IrisArtifact | null {
  const parsed = IrisArtifactSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
