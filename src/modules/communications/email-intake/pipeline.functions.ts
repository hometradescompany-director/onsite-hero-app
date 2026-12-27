// Saved pipeline leads, read and moved with the caller's own access so the
// database's staff and organisation rules decide what is visible.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DB_STAGES, stageLabel, type SavedLead } from "./pipeline";

export const listSavedLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SavedLead[]> => {
    const { data, error } = await context.supabase
      .from("leads")
      .select("id,title,stage,source,value_estimate,notes,source_receipt,customers(name)")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(200);
    if (error) throw new Error("Saved leads could not be loaded.");
    return (data ?? []).map((l) => ({
      id: l.id,
      title: l.title,
      stage: stageLabel(l.stage),
      source: l.source,
      value: Number(l.value_estimate ?? 0),
      notes: l.notes,
      customerName: (l.customers as { name?: string } | null)?.name ?? null,
      fromEmail: l.source_receipt !== null,
    }));
  });

export const setSavedLeadStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), stage: z.enum(DB_STAGES) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("leads").update({ stage: data.stage }).eq("id", data.id).select("id").maybeSingle();
    if (error || !row) throw new Error("The lead's stage could not be changed.");
    return { id: row.id };
  });
