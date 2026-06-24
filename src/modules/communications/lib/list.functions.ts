// Read paths for communications: per-customer thread, per-property
// projection, and the relationship dashboard summary (LTV, health,
// open quotes/invoices, last contact, etc.).

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { CommunicationRow, CustomerRelationshipSummary } from "../types";

export const listCommunications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { customer_id?: string; property_id?: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    let q = supabase.from("communications")
      .select("*, communication_links(id,target_kind,target_id,confidence,reason)")
      .order("occurred_at", { ascending: false })
      .limit(data.limit ?? 500);
    if (data.customer_id) q = q.eq("customer_id", data.customer_id);
    if (data.property_id) q = q.eq("property_id", data.property_id);
    const { data: rows, error } = await q;
    if (error) throw error;
    return (rows ?? []) as Array<CommunicationRow & { communication_links: any[] }>;
  });

/** Customer relationship dashboard — aggregated metrics. */
export const getRelationshipSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { customer_id?: string }) => d)
  .handler(async ({ data, context }): Promise<CustomerRelationshipSummary[]> => {
    const { supabase } = context;
    const cq = supabase.from("customers").select("id,name");
    const { data: customers, error: cErr } = data.customer_id
      ? await cq.eq("id", data.customer_id)
      : await cq.order("name");
    if (cErr) throw cErr;

    const ids = (customers ?? []).map((c) => c.id);
    if (!ids.length) return [];

    const [qRes, iRes, jRes, mRes] = await Promise.all([
      supabase.from("quotes").select("customer_id,status,total,created_at,accepted_at").in("customer_id", ids),
      supabase.from("invoices").select("customer_id,status,total,balance_due,created_at,paid_at").in("customer_id", ids),
      supabase.from("jobs").select("customer_id,status,completed_at").in("customer_id", ids),
      supabase.from("communications").select("customer_id,occurred_at,direction").in("customer_id", ids),
    ]);

    const now = Date.now();
    return (customers ?? []).map((c) => {
      const q = (qRes.data ?? []).filter((x: any) => x.customer_id === c.id);
      const i = (iRes.data ?? []).filter((x: any) => x.customer_id === c.id);
      const j = (jRes.data ?? []).filter((x: any) => x.customer_id === c.id);
      const m = (mRes.data ?? []).filter((x: any) => x.customer_id === c.id);

      const completedJobs = j.filter((x: any) => x.status === "completed" || x.completed_at);
      const total_revenue = i.filter((x: any) => x.status === "paid")
        .reduce((s: number, x: any) => s + Number(x.total ?? 0), 0);
      const openQuotes = q.filter((x: any) => x.status !== "accepted" && x.status !== "declined");
      const openInvoices = i.filter((x: any) => x.status !== "paid" && (x.balance_due ?? 0) > 0);

      const allDates = [
        ...m.map((x: any) => x.occurred_at),
        ...q.map((x: any) => x.created_at),
        ...i.map((x: any) => x.created_at),
        ...j.map((x: any) => x.completed_at),
      ].filter(Boolean).sort();

      const first_contact_at = allDates[0] ?? null;
      const last_contact_at = m.length
        ? m.map((x: any) => x.occurred_at).sort().slice(-1)[0]
        : (allDates.slice(-1)[0] ?? null);
      const last_service_at = completedJobs.length
        ? completedJobs.map((x: any) => x.completed_at).filter(Boolean).sort().slice(-1)[0] ?? null
        : null;

      // Health: recency of contact + open balance penalty + completion bonus.
      const daysSinceContact = last_contact_at
        ? (now - new Date(last_contact_at).getTime()) / 86400000 : 999;
      const recency = Math.max(0, 1 - daysSinceContact / 180); // 6 months
      const openPenalty = Math.min(1, openInvoices.length * 0.15);
      const completionBonus = Math.min(0.3, completedJobs.length * 0.05);
      const health_score = Math.round(Math.max(0, Math.min(1, recency - openPenalty + completionBonus)) * 100);

      return {
        customer_id: c.id,
        customer_name: c.name,
        first_contact_at,
        last_contact_at,
        last_service_at,
        total_jobs: completedJobs.length,
        total_revenue,
        avg_job_value: completedJobs.length ? total_revenue / completedJobs.length : 0,
        open_quotes: openQuotes.length,
        open_quote_total: openQuotes.reduce((s: number, x: any) => s + Number(x.total ?? 0), 0),
        open_invoices: openInvoices.length,
        open_invoice_total: openInvoices.reduce((s: number, x: any) => s + Number(x.balance_due ?? x.total ?? 0), 0),
        comm_count: m.length,
        health_score,
        ltv: total_revenue,
      };
    });
  });
