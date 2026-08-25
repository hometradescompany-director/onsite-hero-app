// Thin server-function wrapper: mint a one-time link for an observed report.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mintReportShare } from "./github-share.server";

export interface MintShareInput {
  report: unknown;
  focusAccount?: string;
}

export interface MintShareResult {
  path: string;
  expiresAt: string;
}

export const createGithubReportShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: MintShareInput) => {
    if (!input || typeof input.report !== "object" || input.report === null) {
      throw new Error("A previously observed report is required.");
    }
    const focus =
      typeof input.focusAccount === "string" && input.focusAccount.trim()
        ? input.focusAccount.trim().slice(0, 120)
        : "unknown";
    return { report: input.report, focusAccount: focus };
  })
  .handler(async ({ data, context }): Promise<MintShareResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const minted = await mintReportShare(supabaseAdmin, {
      payload: data.report,
      focusAccount: data.focusAccount,
      createdBy: (context as { userId?: string }).userId ?? null,
    });
    return {
      path: `/api/public/v1/github-report/${minted.token}`,
      expiresAt: minted.expiresAt,
    };
  });
