// Append-only cost history. Materials, labour, equipment, supplier lines and
// assemblies all record price changes here rather than overwriting a single
// column. `recordCost` closes the previous open window and inserts a new one,
// giving effective_from / effective_to bookkeeping for free.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { CostHistoryRow, JsonObject } from "../types";

export const recordCost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    entity_kind: string;
    entity_id: string;
    cost_type: string;
    amount: number;
    currency?: string;
    unit?: string;
    supplier_id?: string;
    source?: string;
    source_ref?: string;
    reason?: string;
    effective_from?: string;
    metadata?: JsonObject;
  }) => d)
  .handler(async ({ data, context }) => {
    if (!data.cost_type?.trim()) throw new Error("cost_type required");
    if (!Number.isFinite(data.amount)) throw new Error("amount must be a number");
    // The database dates every entry at the moment it is written; a requested
    // effective_from is ignored so history cannot be backdated.
    const from = new Date().toISOString();
    await context.supabase.from("cost_history")
      .update({ effective_to: from } as never)
      .match({ entity_kind: data.entity_kind, entity_id: data.entity_id, cost_type: data.cost_type })
      .is("effective_to", null);
    const { data: row, error } = await context.supabase.from("cost_history").insert({
      entity_kind: data.entity_kind,
      entity_id: data.entity_id,
      cost_type: data.cost_type,
      amount: data.amount,
      currency: data.currency ?? "AUD",
      unit: data.unit ?? null,
      supplier_id: data.supplier_id ?? null,
      source: data.source ?? null,
      source_ref: data.source_ref ?? null,
      effective_from: from,
      reason: data.reason ?? null,
      changed_by: context.userId,
      metadata: (data.metadata ?? {}) as never,
    } as never).select("*").single();
    if (error) throw error;
    return row as CostHistoryRow;
  });

export const listCostHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entity_kind: string; entity_id: string; cost_type?: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("cost_history").select("*")
      .eq("entity_kind", data.entity_kind).eq("entity_id", data.entity_id);
    if (data.cost_type) q = q.eq("cost_type", data.cost_type);
    const { data: rows, error } = await q
      .order("effective_from", { ascending: false })
      .limit(Math.min(Math.max(data.limit ?? 100, 1), 500));
    if (error) throw error;
    return (rows ?? []) as CostHistoryRow[];
  });

export const currentCost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entity_kind: string; entity_id: string; cost_type?: string }) => d)
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("current_costs").select("*")
      .eq("entity_kind", data.entity_kind).eq("entity_id", data.entity_id);
    if (data.cost_type) q = q.eq("cost_type", data.cost_type);
    const { data: rows, error } = await q;
    if (error) throw error;
    return (rows ?? []) as Pick<CostHistoryRow,
      "entity_kind" | "entity_id" | "cost_type" | "amount" | "currency" | "unit" | "supplier_id" | "effective_from" | "source">[];
  });
