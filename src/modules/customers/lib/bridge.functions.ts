// Legacy-to-DB customer bridge.
//
// The `/customers/$id` route is powered by the local Zustand store (mock ids
// like `8czyxfx3`), while the universal spine (entity_relationships,
// entity_notes, entity_attachments) uses real Postgres uuids on
// public.customers.
//
// Rather than migrate the whole legacy CRM in one go, `ensureDbCustomer`
// upserts a real DB customers row for a given legacy identity (phone/email/
// name) and returns its uuid. Any downstream feature that needs a stable
// uuid (notes, files, relationships, portal linkage) should call this first
// and then use the returned id.
//
// This is intentionally idempotent: repeated calls with the same phone/email
// resolve to the same row.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const ensureDbCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    legacy_id?: string | null;
    name: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
  }) => d)
  .handler(async ({ data, context }) => {
    const supa = context.supabase;
    const name = (data.name ?? "").trim();
    const phone = (data.phone ?? "").trim() || null;
    const email = (data.email ?? "").trim().toLowerCase() || null;

    // 1) Try to find an existing row by strongest identity first.
    const tryFind = async (col: "email" | "phone" | "name", val: string) => {
      const { data: rows, error } = await supa
        .from("customers").select("id, name, phone, email").eq(col, val).limit(1);
      if (error) throw error;
      return rows?.[0] ?? null;
    };
    let existing = null as null | { id: string };
    if (email) existing = await tryFind("email", email);
    if (!existing && phone) existing = await tryFind("phone", phone);
    if (!existing && name) existing = await tryFind("name", name);

    if (existing) return { id: existing.id, created: false };

    // 2) Otherwise create a minimal DB record. Any legacy address is stashed
    // in metadata so we don't invent property links here — those belong to
    // the properties spine and should be created via the RelationshipsPanel
    // or the property-resolver.
    const insertPayload: Record<string, unknown> = { name: name || "Unnamed" };
    if (phone) insertPayload.phone = phone;
    if (email) insertPayload.email = email;
    if (data.address) insertPayload.address = data.address;
    const { data: row, error } = await supa
      .from("customers").insert(insertPayload as never).select("id").single();
    if (error) throw error;
    return { id: row!.id as string, created: true };
  });
