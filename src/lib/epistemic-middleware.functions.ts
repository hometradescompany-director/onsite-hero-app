// Scoring transport — thin wrapper over the pure epistemic middleware.
// No storage, no events, no writes. The doctrine stays testable without this.
import { createServerFn } from "@tanstack/react-start";
import { scoreDoctrineCandidate } from "@/modules/epistemic-middleware";
import { propositionSchema } from "./epistemic-middleware.server";

export const scoreProposition = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => propositionSchema.parse(data))
  .handler(async ({ data }) => scoreDoctrineCandidate(data));
