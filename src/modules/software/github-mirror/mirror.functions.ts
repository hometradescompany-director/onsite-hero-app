// GitHub redundancy — admin-gated, read-only server functions.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function requireAdmin(context: any) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!isAdmin) throw new Error("Forbidden");
}

/** Read-only redundancy status: target, custody facts, last verification, blockers. */
export const getGithubMirrorStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context as any);
    const { observeMirror } = await import("./mirror.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return observeMirror({ db: supabaseAdmin as any });
  });

/** Verify redundancy. Reads GitHub and records the result in Atlas; never writes to GitHub. */
export const verifyGithubRedundancy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context as any);
    const { verifyRedundancy } = await import("./mirror.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return verifyRedundancy({ db: supabaseAdmin as any, actorUserId: (context as any).userId });
  });
