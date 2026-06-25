// Customer Timeline — unified read for the customer cell.
//
// Mirrors getPropertyTimeline (properties/lib/properties.functions.ts)
// but projected through the customer lens: quotes, jobs, invoices,
// documents, communications, plus any property-level events for
// properties the customer is/was linked to. Read-only projection;
// no parallel events table.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface CustomerTimelineEntry {
  id: string;
  at: string;                 // ISO timestamp
  kind: string;               // canonical event name
  pillar: "operations" | "communications" | "strategy" | "steward" | "intelligence";
  cellKind: string;
  cellId: string;
  label: string;
  payload: Record<string, unknown>;
}

export const getCustomerTimeline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { customer_id: string; limit?: number }) => d)
  .handler(async ({ data, context }): Promise<CustomerTimelineEntry[]> => {
    const { supabase } = context;
    const cid = data.customer_id;
    const lim = Math.min(Math.max(data.limit ?? 300, 1), 1000);

    // Pull the properties this customer has ever been linked to (active or
    // historical) so the timeline includes events about their homes — not
    // just their personal records.
    const { data: links } = await supabase
      .from("customer_properties")
      .select("property_id")
      .eq("customer_id", cid);
    const propertyIds = Array.from(new Set((links ?? []).map((r: any) => r.property_id).filter(Boolean)));

    const [evCust, evProp, qRes, jRes, iRes, dRes, cRes] = await Promise.all([
      supabase.from("system_events")
        .select("id,name,pillar,cell_kind,cell_id,payload,occurred_at")
        .eq("cell_kind", "customer").eq("cell_id", cid)
        .order("occurred_at", { ascending: false }).limit(lim),
      propertyIds.length
        ? supabase.from("system_events")
            .select("id,name,pillar,cell_kind,cell_id,payload,occurred_at")
            .eq("cell_kind", "property").in("cell_id", propertyIds)
            .order("occurred_at", { ascending: false }).limit(lim)
        : Promise.resolve({ data: [] as any[] }),
      supabase.from("quotes")
        .select("id,number,title,status,total,created_at,accepted_at")
        .eq("customer_id", cid),
      supabase.from("jobs")
        .select("id,title,status,created_at,scheduled_for,completed_at")
        .eq("customer_id", cid),
      supabase.from("invoices")
        .select("id,number,status,total,created_at,paid_at")
        .eq("customer_id", cid),
      supabase.from("document_uploads")
        .select("id,original_filename,kind,doc_number,doc_date,created_at,status")
        .eq("customer_id", cid),
      supabase.from("communications")
        .select("id,channel,direction,body,occurred_at,contact_handle")
        .eq("customer_id", cid)
        .order("occurred_at", { ascending: false }).limit(lim),
    ]);

    const out: CustomerTimelineEntry[] = [];

    const pushEv = (e: any) => out.push({
      id: `ev:${e.id}`, at: e.occurred_at, kind: e.name, pillar: e.pillar,
      cellKind: e.cell_kind, cellId: e.cell_id,
      label: humanize(e.name, e.payload),
      payload: e.payload ?? {},
    });
    (evCust.data ?? []).forEach(pushEv);
    (evProp.data ?? []).forEach(pushEv);

    (qRes.data ?? []).forEach((q: any) => out.push({
      id: `q:${q.id}`, at: q.accepted_at ?? q.created_at,
      kind: q.status === "accepted" ? "quote.accepted" : "quote.created",
      pillar: "operations", cellKind: "quote", cellId: q.id,
      label: `Quote ${q.number ?? ""} · ${q.title ?? ""} · $${q.total ?? 0}`.trim(),
      payload: { status: q.status, total: q.total },
    }));
    (jRes.data ?? []).forEach((j: any) => out.push({
      id: `j:${j.id}`, at: j.completed_at ?? j.scheduled_for ?? j.created_at,
      kind: j.completed_at ? "job.completed" : "job.created",
      pillar: "operations", cellKind: "job", cellId: j.id,
      label: `Job · ${j.title ?? ""} · ${j.status ?? ""}`,
      payload: { status: j.status },
    }));
    (iRes.data ?? []).forEach((i: any) => out.push({
      id: `i:${i.id}`, at: i.paid_at ?? i.created_at,
      kind: i.paid_at ? "invoice.paid" : "invoice.issued",
      pillar: "operations", cellKind: "invoice", cellId: i.id,
      label: `Invoice ${i.number ?? ""} · $${i.total ?? 0} · ${i.status ?? ""}`.trim(),
      payload: { status: i.status, total: i.total },
    }));
    (dRes.data ?? []).forEach((d: any) => out.push({
      id: `d:${d.id}`, at: d.doc_date ?? d.created_at,
      kind: "document.attached", pillar: "operations",
      cellKind: "document_upload", cellId: d.id,
      label: `${d.kind ?? "Document"} · ${d.original_filename ?? d.doc_number ?? ""}`,
      payload: { status: d.status },
    }));
    (cRes.data ?? []).forEach((c: any) => out.push({
      id: `c:${c.id}`, at: c.occurred_at,
      kind: c.direction === "outbound" ? "communication.sms.sent" : "communication.sms.received",
      pillar: "communications", cellKind: "communication", cellId: c.id,
      label: `${c.channel.toUpperCase()} ${c.direction === "outbound" ? "→" : "←"} ${c.contact_handle ?? ""}: ${(c.body ?? "").slice(0, 80)}`,
      payload: { channel: c.channel, direction: c.direction },
    }));

    // De-dup ev rows that also appear as projected facts (e.g. event
    // `quote.created` + the quote row itself). Prefer event row if both
    // share kind+cellId (keeps the actor metadata).
    const seen = new Set<string>();
    const ordered = out
      .filter((x) => x.at)
      .sort((a, b) => (a.at < b.at ? 1 : -1));
    const dedup: CustomerTimelineEntry[] = [];
    for (const x of ordered) {
      const k = `${x.kind}:${x.cellId}`;
      if (seen.has(k)) continue;
      seen.add(k);
      dedup.push(x);
    }
    return dedup.slice(0, lim);
  });

function humanize(name: string, payload: any): string {
  switch (name) {
    case "customer.created": return "Customer created";
    case "customer.updated": return "Customer updated";
    case "property.created": return "Property created";
    case "property.linked_customer": return `Linked to property (${payload?.role ?? "owner"})`;
    case "property.owner_changed": return "Ownership transferred";
    case "property.health_updated": return `Property health · ${payload?.component ?? ""}`;
    case "property.document_attached": return "Document attached to property";
    case "quote.created": return "Quote created";
    case "quote.accepted": return "Quote accepted";
    case "invoice.issued": return "Invoice issued";
    case "invoice.paid": return "Invoice paid";
    case "job.created": return "Job created";
    case "job.completed": return "Job completed";
    case "deposit.received": return "Deposit received";
    case "communication.batch.imported":
      return `Imported ${payload?.inserted ?? 0} messages`;
    case "communication.sms.sent": return "SMS sent";
    case "communication.sms.received": return "SMS received";
    case "document.committed": return "Document committed";
    default: return name;
  }
}
