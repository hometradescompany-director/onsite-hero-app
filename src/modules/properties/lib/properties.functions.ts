// Property cell — server functions. Resolve/create, list, get, timeline,
// link customer, update components. All authenticated.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type {
  PropertyRow, CustomerPropertyRole, PropertyComponentKind,
  PropertyComponentCondition, PropertyRiskLevel, PropertyTimelineEntry,
} from "../types";

interface ResolveInput {
  address_line1: string;
  suburb?: string;
  state?: string;
  postcode?: string;
}

/** Resolve an existing property by normalized address, or create one. */
export const resolveOrCreateProperty = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: ResolveInput) => d)
  .handler(async ({ data }) => {
    if (!data.address_line1?.trim()) throw new Error("Address required");
    // Privileged RPC (service-role only); reached through this authenticated
    // server function rather than directly from the Data API.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: id, error } = await supabaseAdmin.rpc("resolve_or_create_property", {
      _address_line1: data.address_line1,
      _suburb: data.suburb ?? undefined,
      _state: data.state ?? undefined,
      _postcode: data.postcode ?? undefined,
    });
    if (error) throw error;
    return { propertyId: id as string };
  });

export const listProperties = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("properties")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return (data ?? []) as PropertyRow[];
  });

export const getProperty = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const [propRes, linkRes, compRes] = await Promise.all([
      supabase.from("properties").select("*").eq("id", data.id).maybeSingle(),
      supabase.from("customer_properties")
        .select("id,customer_id,role,is_primary,valid_from,valid_to,notes,customers(id,name,email,phone)")
        .eq("property_id", data.id),
      supabase.from("property_components").select("*").eq("property_id", data.id),
    ]);
    if (propRes.error) throw propRes.error;
    if (!propRes.data) throw new Error("Property not found");
    return {
      property: propRes.data as PropertyRow,
      customers: linkRes.data ?? [],
      components: compRes.data ?? [],
    };
  });

export const createProperty = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: Partial<PropertyRow> & { address_line1: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("properties")
      .insert({
        address_line1: data.address_line1,
        address_line2: data.address_line2 ?? null,
        suburb: data.suburb ?? null,
        state: data.state ?? null,
        postcode: data.postcode ?? null,
        property_type: data.property_type ?? null,
        construction_year: data.construction_year ?? null,
        storeys: data.storeys ?? null,
        roof_type: data.roof_type ?? null,
        wall_type: data.wall_type ?? null,
        ownership_status: data.ownership_status ?? null,
        notes: data.notes ?? null,
      })
      .select("*")
      .single();
    if (error) throw error;
    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    await adminEmitEvents([{
      name: "property.created", pillar: "operations",
      cellKind: "property", cellId: row.id,
      payload: { source: "manual" },
    }], { actorUserId: context.userId });
    return row as PropertyRow;
  });

export const linkCustomerToProperty = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    customer_id: string;
    property_id: string;
    role?: CustomerPropertyRole;
    is_primary?: boolean;
  }) => d)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const role = data.role ?? "owner";
    const wantsPrimary = data.is_primary ?? (role === "owner");

    // Two paths:
    //   (a) is_primary owner → atomic transfer RPC closes any prior primary
    //       owner on this property; emits property.owner_changed when so.
    //   (b) anything else → plain insert, ignore unique-active conflict.
    let ownerChanged = false;
    let priorOwnerId: string | null = null;

    if (wantsPrimary && role === "owner") {
      // Verify both records belong to the caller's active organisation via
      // caller-scoped RLS before invoking the service-role transfer RPC.
      const [propCheck, custCheck] = await Promise.all([
        supabase.from("properties").select("id").eq("id", data.property_id).maybeSingle(),
        supabase.from("customers").select("id").eq("id", data.customer_id).maybeSingle(),
      ]);
      if (propCheck.error || !propCheck.data || custCheck.error || !custCheck.data) {
        throw new Error("Forbidden — property and customer must belong to your active organization.");
      }

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: rpc, error: rpcErr } = await supabaseAdmin.rpc("transfer_property_primary", {
        _property_id: data.property_id,
        _customer_id: data.customer_id,
        _role: role,
      });
      if (rpcErr) throw rpcErr;
      const row = Array.isArray(rpc) ? rpc[0] : rpc;
      ownerChanged = !!row?.owner_changed;
      priorOwnerId = (row?.prior_owner_id as string | null | undefined) ?? null;
    } else {
      const { error } = await supabase.from("customer_properties").insert({
        customer_id: data.customer_id,
        property_id: data.property_id,
        role,
        is_primary: wantsPrimary,
      });
      if (error && !error.message?.includes("duplicate")) throw error;
    }

    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    const events: any[] = [{
      name: "property.linked_customer", pillar: "communications",
      cellKind: "property", cellId: data.property_id,
      payload: { customer_id: data.customer_id, role, is_primary: wantsPrimary },
    }];
    if (ownerChanged) {
      events.push({
        name: "property.owner_changed", pillar: "operations",
        cellKind: "property", cellId: data.property_id,
        payload: { new_owner_id: data.customer_id, prior_owner_id: priorOwnerId },
      });
    }
    await adminEmitEvents(events, { actorUserId: context.userId });
    return { ok: true, ownerChanged, priorOwnerId };
  });

export const upsertPropertyComponent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    property_id: string;
    component: PropertyComponentKind;
    condition?: PropertyComponentCondition | null;
    risk_level?: PropertyRiskLevel | null;
    last_inspection_at?: string | null;
    last_service_at?: string | null;
    notes?: string | null;
  }) => d)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("property_components").upsert({
      property_id: data.property_id,
      component: data.component,
      condition: data.condition ?? null,
      risk_level: data.risk_level ?? null,
      last_inspection_at: data.last_inspection_at ?? null,
      last_service_at: data.last_service_at ?? null,
      notes: data.notes ?? null,
    }, { onConflict: "property_id,component" });
    if (error) throw error;
    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    await adminEmitEvents([{
      name: "property.health_updated", pillar: "operations",
      cellKind: "property", cellId: data.property_id,
      payload: {
        component: data.component,
        condition: data.condition ?? null,
        risk_level: data.risk_level ?? null,
      },
    }], { actorUserId: context.userId });
    return { ok: true };
  });

/**
 * Build a property's unified timeline by reading existing rows from
 * jobs/quotes/invoices/document_uploads/system_events that point at this
 * property. We do NOT create a parallel events table — we project existing
 * data through the property lens.
 */
export const getPropertyTimeline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { property_id: string }) => d)
  .handler(async ({ data, context }): Promise<PropertyTimelineEntry[]> => {
    const { supabase } = context;
    const pid = data.property_id;

    const [evRes, qRes, jRes, iRes, dRes, cRes] = await Promise.all([
      supabase.from("system_events")
        .select("id,name,pillar,cell_kind,cell_id,payload,occurred_at")
        .eq("cell_kind", "property").eq("cell_id", pid)
        .order("occurred_at", { ascending: false }).limit(200),
      supabase.from("quotes").select("id,number,title,status,total,created_at,accepted_at").eq("property_id", pid),
      supabase.from("jobs").select("id,title,status,created_at,scheduled_for,completed_at").eq("property_id", pid),
      supabase.from("invoices").select("id,number,status,total,created_at,paid_at").eq("property_id", pid),
      supabase.from("document_uploads").select("id,original_filename,kind,doc_number,doc_date,created_at,status").eq("property_id", pid),
      supabase.from("communications").select("id,channel,direction,body,occurred_at,contact_handle").eq("property_id", pid).order("occurred_at", { ascending: false }).limit(200),
    ]);

    const out: PropertyTimelineEntry[] = [];
    (evRes.data ?? []).forEach((e: any) => out.push({
      id: `ev:${e.id}`, at: e.occurred_at, kind: e.name, pillar: e.pillar,
      cellKind: e.cell_kind, cellId: e.cell_id,
      label: humanizeEvent(e.name, e.payload),
      payload: e.payload ?? {},
    }));
    (qRes.data ?? []).forEach((q: any) => out.push({
      id: `q:${q.id}`, at: q.accepted_at ?? q.created_at,
      kind: q.status === "accepted" ? "quote.accepted" : "quote.created", pillar: "operations",
      cellKind: "quote", cellId: q.id,
      label: `Quote ${q.number ?? ""} · ${q.title ?? ""} · $${q.total ?? 0}`.trim(),
      payload: { status: q.status, total: q.total },
    }));
    (jRes.data ?? []).forEach((j: any) => out.push({
      id: `j:${j.id}`, at: j.completed_at ?? j.scheduled_for ?? j.created_at,
      kind: j.completed_at ? "job.completed" : "job.created", pillar: "operations",
      cellKind: "job", cellId: j.id,
      label: `Job · ${j.title ?? ""} · ${j.status ?? ""}`,
      payload: { status: j.status },
    }));
    (iRes.data ?? []).forEach((i: any) => out.push({
      id: `i:${i.id}`, at: i.paid_at ?? i.created_at,
      kind: i.paid_at ? "invoice.paid" : "invoice.issued", pillar: "operations",
      cellKind: "invoice", cellId: i.id,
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
      pillar: "communications",
      cellKind: "communication", cellId: c.id,
      label: `${c.channel.toUpperCase()} ${c.direction === "outbound" ? "→" : "←"} ${c.contact_handle ?? ""}: ${(c.body ?? "").slice(0, 80)}`,
      payload: { channel: c.channel, direction: c.direction },
    }));

    return out
      .filter((x) => x.at)
      .sort((a, b) => (a.at < b.at ? 1 : -1));
  });

function humanizeEvent(name: string, payload: any): string {
  switch (name) {
    case "property.created": return "Property created";
    case "property.updated": return "Property updated";
    case "property.linked_customer": return `Customer linked (${payload?.role ?? "owner"})`;
    case "property.health_updated": return `Health updated · ${payload?.component ?? ""}`;
    case "property.document_attached": return "Document attached";
    case "property.owner_changed": return "Owner changed";
    case "property.asset_added": return `Asset added · ${payload?.category ?? ""} · ${payload?.name ?? ""}`;
    case "property.asset_updated": return `Asset updated · ${(payload?.fields ?? []).join(", ")}`;
    default: return name;

  }
}
