import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdmin } from "./helpers";
import {
  isPolicyKind,
  resolvePolicies,
  validatePolicy,
  type LivenessPolicyRow,
  type PolicyKind,
} from "./thresholds";

const TABLE = "device_liveness_policies";

/** Staff-readable: stored overrides folded over the built-in defaults. */
export const listLivenessPolicies = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any).from(TABLE).select("*");
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as LivenessPolicyRow[];
    return {
      rows,
      policies: resolvePolicies(rows),
      customisedKinds: rows.map((r) => r.kind).filter(isPolicyKind) as PolicyKind[],
    };
  });

interface SaveInput {
  kind: string;
  expectedIntervalSeconds: number;
  idleFactor: number;
  staleFactor: number;
}

/** Admin-only: store one kind's thresholds. Validated twice — here and by CHECKs. */
export const saveLivenessPolicy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: SaveInput) => {
    if (!isPolicyKind(i?.kind)) throw new Error("Unknown device kind");
    const candidate = {
      expectedIntervalSeconds: Number(i.expectedIntervalSeconds),
      idleFactor: Number(i.idleFactor),
      staleFactor: Number(i.staleFactor),
    };
    const errors = validatePolicy(candidate);
    const messages = Object.values(errors);
    if (messages.length > 0) throw new Error(messages.join(" "));
    return { kind: i.kind as PolicyKind, ...candidate };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row, error } = await (supabaseAdmin as any)
      .from(TABLE)
      .upsert({
        kind: data.kind,
        expected_interval_seconds: data.expectedIntervalSeconds,
        idle_factor: data.idleFactor,
        stale_factor: data.staleFactor,
        updated_by: context.userId,
        updated_at: new Date().toISOString(),
      }, { onConflict: "kind" })
      .select()
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { row: (row ?? null) as LivenessPolicyRow | null };
  });

/** Admin-only: drop the override so the built-in default applies again. */
export const resetLivenessPolicy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { kind: string }) => {
    if (!isPolicyKind(i?.kind)) throw new Error("Unknown device kind");
    return { kind: i.kind as PolicyKind };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).from(TABLE).delete().eq("kind", data.kind);
    if (error) throw new Error(error.message);
    return { kind: data.kind, reset: true };
  });
