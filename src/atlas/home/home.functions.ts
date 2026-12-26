// The browser may render a projection, but never decides who may read it.
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const REFUSAL = "Forbidden: staff or verified researcher only.";

export const getAtlasHome = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (typeof context.userId !== "string" || context.userId.length === 0) throw new Error(REFUSAL);
    // Both checks run as the caller. Each must return an explicit boolean with
    // no error: a failed or malformed lookup denies even when the other is true.
    let staff: { data: unknown; error: unknown };
    let researcher: { data: unknown; error: unknown };
    try {
      [staff, researcher] = await Promise.all([
        context.supabase.rpc("is_staff", { _user_id: context.userId }),
        context.supabase.rpc("has_role", { _user_id: context.userId, _role: "researcher" }),
      ]);
    } catch {
      throw new Error(REFUSAL);
    }
    if (!staff || !researcher || staff.error || researcher.error) throw new Error(REFUSAL);
    if (typeof staff.data !== "boolean" || typeof researcher.data !== "boolean") throw new Error(REFUSAL);
    // Customers and unprivileged members hold neither; no other role opens the overview.
    if (!staff.data && !researcher.data) throw new Error(REFUSAL);
    const { buildAtlasHome } = await import("./model.server");
    return buildAtlasHome();
  });
