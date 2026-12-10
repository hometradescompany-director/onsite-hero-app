// Universal entity search — used by LinkOrCreateDialog to search existing
// records of a given kind before creating a duplicate.
import { createServerFn } from "@tanstack/react-start";
import { safeIlikePattern } from "@/lib/postgrest-filter";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { EntityKind, EntitySearchResult } from "../types";

type Row = Record<string, unknown>;

export const searchEntities = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: EntityKind; q?: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    const limit = Math.min(Math.max(data.limit ?? 20, 1), 50);
    const q = (data.q ?? "").trim();
    const like = safeIlikePattern(q);
    let out: EntitySearchResult[] = [];

    if (data.kind === "customer") {
      let query = context.supabase.from("customers").select("id, name, email, phone").limit(limit);
      if (like) query = query.or(`name.ilike.${like},email.ilike.${like},phone.ilike.${like}`);
      const { data: rows, error } = await query;
      if (error) throw error;
      out = (rows ?? []).map((r: Row) => ({
        kind: "customer", id: r.id as string,
        label: (r.name as string) ?? "Unnamed",
        sublabel: (r.email as string) ?? (r.phone as string) ?? null,
      }));
    } else if (data.kind === "property") {
      let query = context.supabase.from("properties").select("id, address_line1, suburb, state").limit(limit);
      if (like) query = query.or(`address_line1.ilike.${like},suburb.ilike.${like}`);
      const { data: rows, error } = await query;
      if (error) throw error;
      out = (rows ?? []).map((r: Row) => ({
        kind: "property", id: r.id as string,
        label: (r.address_line1 as string) ?? "—",
        sublabel: [r.suburb, r.state].filter(Boolean).join(", ") || null,
      }));
    } else if (data.kind === "quote") {
      let query = context.supabase.from("quotes").select("id, number, status").order("created_at", { ascending: false }).limit(limit);
      if (like) query = query.ilike("number", like);
      const { data: rows, error } = await query;
      if (error) throw error;
      out = (rows ?? []).map((r: Row) => ({
        kind: "quote", id: r.id as string,
        label: (r.number as string) ?? "Quote",
        sublabel: (r.status as string) ?? null,
      }));
    } else if (data.kind === "job") {
      let query = context.supabase.from("jobs").select("id, title, status").order("created_at", { ascending: false }).limit(limit);
      if (like) query = query.ilike("title", like);
      const { data: rows, error } = await query;
      if (error) throw error;
      out = (rows ?? []).map((r: Row) => ({
        kind: "job", id: r.id as string,
        label: (r.title as string) ?? "Job",
        sublabel: (r.status as string) ?? null,
      }));
    } else if (data.kind === "invoice") {
      let query = context.supabase.from("invoices").select("id, number, status").order("created_at", { ascending: false }).limit(limit);
      if (like) query = query.ilike("number", like);
      const { data: rows, error } = await query;
      if (error) throw error;
      out = (rows ?? []).map((r: Row) => ({
        kind: "invoice", id: r.id as string,
        label: (r.number as string) ?? "Invoice",
        sublabel: (r.status as string) ?? null,
      }));
    }
    return out;
  });
