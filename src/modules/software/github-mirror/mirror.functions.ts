// GitHub mirror — admin-gated server functions.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function requireAdmin(context: any) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!isAdmin) throw new Error("Forbidden");
}

/** Read-only redundancy status: target, pinned commit, last backup, blockers. */
export const getGithubMirrorStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context as any);
    const { observeMirror } = await import("./mirror.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return observeMirror({ db: supabaseAdmin as any });
  });

/** One-click sync: create the private repository if missing, then verify. */
export const runGithubMirrorSync = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context as any);
    const { runMirrorSync } = await import("./mirror.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return runMirrorSync({ db: supabaseAdmin as any, actorUserId: (context as any).userId });
  });
