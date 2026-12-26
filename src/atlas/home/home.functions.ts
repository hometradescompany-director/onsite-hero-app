// The browser may render a projection, but never decides who may read it.
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getAtlasHome = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!context.userId) throw new Error("Forbidden: staff only.");
    const { data: staff, error } = await context.supabase.rpc("is_staff", {
      _user_id: context.userId,
    });
    // Researchers and customers are not staff; errors and malformed results deny.
    if (error || staff !== true) throw new Error("Forbidden: staff only.");
    const { buildAtlasHome } = await import("./model.server");
    return buildAtlasHome();
  });
