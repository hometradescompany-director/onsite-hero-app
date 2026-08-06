// Input contract for the epistemic scoring transports. Server-only by filename
// so nothing here can be pulled into a client bundle.
import { z } from "zod";
import { PIPELINE_STAGES } from "@/modules/epistemic-middleware";
import type { PropositionRecord } from "@/modules/epistemic-middleware";

const count = z.number().int().min(0).max(1_000_000);

export const propositionSchema: z.ZodType<PropositionRecord> = z.object({
  id: z.string().min(1).max(200),
  claim: z.string().min(1).max(2000),
  completedStages: z.array(z.enum(PIPELINE_STAGES as unknown as [string, ...string[]])).max(12),
  supportingObservations: count.optional(),
  contradictingObservations: count.optional(),
  assumptionsSurfaced: count.optional(),
  independentDomains: z
    .array(
      z.enum([
        "religion", "philosophy", "engineering", "governance", "biology",
        "ecology", "economics", "psychology", "anthropology", "artificial_intelligence",
      ]),
    )
    .max(10)
    .optional(),
  alternativeExplanations: count.optional(),
  predictionsMade: count.optional(),
  predictionsSucceeded: count.optional(),
  predictionsFailed: count.optional(),
  falsifiers: z.array(z.string().min(1).max(500)).max(50).optional(),
  openUnknowns: count.optional(),
  registersPreserved: z
    .array(z.enum(["literal", "metaphorical", "structural", "symbolic"]))
    .max(4)
    .optional(),
  appealsOffered: z
    .array(z.enum(["age", "novelty", "popularity", "ridicule", "authority"]))
    .max(5)
    .optional(),
  humanRatified: z.boolean().optional(),
  lastReviewedAt: z.string().min(1).max(60).optional(),
  revisions: count.optional(),
  failureModesDiscovered: count.optional(),
}) as z.ZodType<PropositionRecord>;
