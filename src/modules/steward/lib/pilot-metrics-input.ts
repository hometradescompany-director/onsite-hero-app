import { z } from "zod";

const creditValue = z.number().finite().nonnegative().nullable().optional();
export const pilotMeasurementInput = z.object({
  dryRun: z.boolean().default(false),
  creditBasis: z.enum(["requested", "recorded"]).default("requested"),
  label: z.string().trim().max(120).optional(),
  windowStart: z.string().datetime().optional(),
  windowEnd: z.string().datetime().optional(),
  runCredits: z.object({
    database: creditValue,
    functions: creditValue,
    network: creditValue,
    storage: creditValue,
    realtime: creditValue,
    database_instance_hours: creditValue,
  }).strict().nullable().optional(),
}).strict().superRefine((input, ctx) => {
  if (input.runCredits && (!input.windowStart || !input.windowEnd)) {
    ctx.addIssue({ code: "custom", message: "Credit measurements require a recording window" });
  }
  if (input.windowStart && input.windowEnd && Date.parse(input.windowStart) > Date.parse(input.windowEnd)) {
    ctx.addIssue({ code: "custom", message: "Recording window must end after it starts" });
  }
});
export type RecordPilotMeasurementInput = z.infer<typeof pilotMeasurementInput>;

