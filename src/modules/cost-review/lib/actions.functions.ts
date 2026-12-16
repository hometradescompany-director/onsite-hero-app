// Cost Review — write-side server functions.
//
// Only mutate DRAFT quotes. Accepted quotes and jobs are load-bearing
// history; the actions here either preserve their snapshot (event-only)
// or duplicate them into a fresh draft with current pricing.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";

async function requireStaff(context: { supabase: any; userId: string }): Promise<void> {
  const { data, error } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
  if (error || data !== true) throw new Error("Forbidden: staff access is required.");
}

async function loadQuote(sb: any, quoteId: string) {
  const { data, error } = await sb.from("quotes").select("*").eq("id", quoteId).single();
  if (error) throw error;
  return data;
}

async function currentUnitPriceFor(sb: any, line: any): Promise<number> {
  if (line.source_library_kind && line.source_library_id) {
    const { data } = await sb.from("current_costs").select("amount")
      .eq("entity_kind", line.source_library_kind).eq("entity_id", line.source_library_id).limit(1);
    if (data?.[0]) return Number(data[0].amount);
  }
  if (line.assembly_id) {
    const { data } = await sb.from("assemblies").select("default_price").eq("id", line.assembly_id).limit(1);
    if (data?.[0]?.default_price != null) return Number(data[0].default_price);
  }
  return Number(line.unit_price);
}

export const recalculateDraftQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { quote_id: string }) => d)
  .handler(async ({ data, context }) => {
    await requireStaff(context);
    const sb = context.supabase as any;
    const quote = await loadQuote(sb, data.quote_id);
    if (quote.status !== "draft") {
      throw new Error("Only draft quotes can be recalculated. Duplicate the quote to re-price.");
    }
    const { data: lines, error } = await sb.from("quote_line_items").select("*").eq("quote_id", data.quote_id);
    if (error) throw error;
    let subtotal = 0;
    const now = new Date().toISOString();
    for (const li of lines ?? []) {
      const unit = await currentUnitPriceFor(sb, li);
      const amount = Math.round(unit * Number(li.quantity) * 100) / 100;
      const { data: savedLine, error: lineError } = await sb.from("quote_line_items")
        .update({ unit_price: unit, amount, synced_at: now }).eq("id", li.id).select("id");
      if (lineError || !savedLine?.length) throw new Error("The quote could not be recalculated.");
      subtotal += amount;
    }
    const tax = Math.round(subtotal * (Number(quote.tax) / Math.max(Number(quote.subtotal) || 1, 1)) * 100) / 100;
    const total = Math.round((subtotal + tax) * 100) / 100;
    const { data: savedQuote, error: quoteError } = await sb.from("quotes")
      .update({ subtotal, tax, total }).eq("id", quote.id).select("id");
    // History is written only after the new totals were really saved.
    if (quoteError || !savedQuote?.length) throw new Error("The quote could not be recalculated.");
    await adminEmitEvents([{
      name: "quote.recalculated", pillar: "operations", cellKind: "quote", cellId: quote.id,
      payload: { number: quote.number, previous_total: Number(quote.total), new_total: total },
    }], { actorUserId: context.userId });
    return { ok: true, subtotal, tax, total };
  });

export const preserveQuoteSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { quote_id: string; reason?: string }) => d)
  .handler(async ({ data, context }) => {
    await requireStaff(context);
    const sb = context.supabase as any;
    const quote = await loadQuote(sb, data.quote_id);
    await adminEmitEvents([{
      name: "quote.snapshot_preserved", pillar: "steward", cellKind: "quote", cellId: quote.id,
      payload: { number: quote.number, status: quote.status, reason: data.reason ?? null, total: Number(quote.total) },
    }], { actorUserId: context.userId });
    return { ok: true };
  });

export const duplicateQuoteWithCurrentPricing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { quote_id: string }) => d)
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const src = await loadQuote(sb, data.quote_id);
    const { data: lines } = await sb.from("quote_line_items").select("*").eq("quote_id", data.quote_id);

    const { data: created, error } = await sb.from("quotes").insert({
      customer_id: src.customer_id, property_id: src.property_id, category: src.category,
      title: `${src.title} (re-priced)`, status: "draft",
      whats_included: src.whats_included, conditions: src.conditions, warranty: src.warranty,
      valid_until: src.valid_until, subtotal: 0, tax: 0, total: 0, created_by: context.userId,
    }).select("*").single();
    if (error) throw error;

    let subtotal = 0;
    const now = new Date().toISOString();
    for (const li of lines ?? []) {
      const unit = await currentUnitPriceFor(sb, li);
      const amount = Math.round(unit * Number(li.quantity) * 100) / 100;
      subtotal += amount;
      await sb.from("quote_line_items").insert({
        quote_id: created.id, description: li.description, quantity: li.quantity,
        unit_price: unit, amount, position: li.position, sop_included: li.sop_included,
        workmanship_standards: li.workmanship_standards, why_it_matters: li.why_it_matters,
        materials: li.materials, optional_upgrades: li.optional_upgrades,
        warranty_note: li.warranty_note, media: li.media,
        assembly_id: li.assembly_id, quote_module_id: li.quote_module_id,
        source_library_kind: li.source_library_kind, source_library_id: li.source_library_id,
        synced_at: now,
      });
    }
    await sb.from("quotes").update({ subtotal, total: subtotal }).eq("id", created.id);
    await adminEmitEvents([{
      name: "quote.duplicated_with_current_pricing", pillar: "operations", cellKind: "quote", cellId: created.id,
      payload: { source_quote_id: src.id, source_number: src.number, new_number: created.number, new_total: subtotal },
    }], { actorUserId: context.userId });
    return { ok: true, new_quote_id: created.id, new_number: created.number, total: subtotal };
  });

export const markImpactReviewed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entity_kind: string; entity_id: string; notes?: string }) => ({
    entity_kind: String(d?.entity_kind ?? "").slice(0, 40),
    entity_id: String(d?.entity_id ?? "").slice(0, 80),
    notes: typeof d?.notes === "string" ? d.notes.slice(0, 2000) : undefined,
  }))
  .handler(async ({ data, context }) => {
    await requireStaff(context);
    if (!/^[a-z_]{1,40}$/.test(data.entity_kind) || !data.entity_id) throw new Error("A valid entity is required.");
    await adminEmitEvents([{
      name: "cost.impact_reviewed", pillar: "intelligence",
      cellKind: data.entity_kind, cellId: data.entity_id,
      payload: { notes: data.notes ?? null },
    }], { actorUserId: context.userId });
    return { ok: true };
  });
