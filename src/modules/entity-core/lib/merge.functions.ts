// Admin-only customer merge.
//
// DOCTRINE (see src/modules/relationships/DOCTRINE.md §5):
//   "Duplicates are resolved by merge/archive, never silent creation."
//   This is the merge path — moves every dependent row from the source
//   customer onto the canonical target, archives the source, and emits
//   `entity.merged`. Backed by public.merge_customers(uuid, uuid), which
//   is SECURITY DEFINER and gated by is_staff().
//
// Future kinds (property, quote, ...) should follow the same shape:
// a merge_<kind> SQL fn + a serverFn wrapper here.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type MergeResult = {
  source: string;
  target: string;
  moved: Record<string, number>;
};

export const mergeCustomers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { source_id: string; target_id: string }) => {
    const re = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!re.test(d.source_id) || !re.test(d.target_id))
      throw new Error("source_id and target_id must be canonical UUIDs");
    if (d.source_id === d.target_id) throw new Error("source and target must differ");
    return d;
  })
  .handler(async ({ data, context }): Promise<MergeResult> => {
    // Admin-only. is_staff() is re-checked inside the SQL fn as defence in depth.
    const { data: isAdmin, error: roleErr } = await context.supabase
      .rpc("has_role", { _user_id: context.userId, _role: "admin" as never });
    if (roleErr) throw roleErr;
    if (!isAdmin) throw new Error("Forbidden — admin role required to merge customers");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: res, error } = await supabaseAdmin.rpc("merge_customers" as never, {
      _source: data.source_id, _target: data.target_id,
    } as never);
    if (error) throw error;
    return res as unknown as MergeResult;
  });
