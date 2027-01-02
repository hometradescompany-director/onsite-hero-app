import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { ENGINEERING_MAX_PAGE, parseEngineeringRepository } from "./engineering-pr";

export const listEngineeringBacklog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ page: z.number().int().min(1).max(ENGINEERING_MAX_PAGE) }))
  .handler(async ({ data, context }) => {
    const { requireGitHubOwner } = await import("./github-direct.server");
    await requireGitHubOwner(context.supabase, context.userId);
    const { engineeringGateway, listEngineeringPRs } = await import("./engineering-pr.server");
    return listEngineeringPRs(
      data.page,
      engineeringGateway(process.env.GITHUB_API_KEY, process.env.LOVABLE_API_KEY),
    );
  });

export const inspectEngineeringBacklogPR = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      repository: z.string().refine((r) => parseEngineeringRepository(r) !== null),
      number: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    }),
  )
  .handler(async ({ data, context }) => {
    const { requireGitHubOwner } = await import("./github-direct.server");
    await requireGitHubOwner(context.supabase, context.userId);
    const { engineeringGateway, inspectEngineeringPR } = await import("./engineering-pr.server");
    return inspectEngineeringPR(
      data.repository,
      data.number,
      engineeringGateway(process.env.GITHUB_API_KEY, process.env.LOVABLE_API_KEY),
    );
  });
