// Canonical entity creation with duplicate detection.
//
// DOCTRINE:
//   • Every manual customer/property creation goes through these functions.
//   • Callers MUST first call findCustomerDuplicates / findPropertyDuplicates,
//     show matches to the user, and pass on_duplicate explicitly.
//   • Never silently upsert. The old ensureDbCustomer bridge was removed —
//     it violated rule #5 (silent creation).
//
// Matching order (documented in DOCTRINE.md §Source-of-truth rule #5):
//   customers: email → phone (normalized) → normalized name
//   properties: address_hash (via existing resolve_or_create_property RPC)
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// ---------- utilities ----------
const normPhone = (p?: string | null) =>
  (p ?? "").replace(/[^0-9]/g, "") || null;
const normEmail = (e?: string | null) =>
  (e ?? "").trim().toLowerCase() || null;
const normName = (n?: string | null) =>
  (n ?? "").trim().toLowerCase().replace(/\s+/g, " ") || null;

export type DuplicateMatch = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  score: number;          // 0..1
  matched_on: string[];   // ['email'] | ['phone'] | ['name'] | ...
};

// ---------- customers ----------
export const findCustomerDuplicates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  }) => d)
  .handler(async ({ data, context }): Promise<DuplicateMatch[]> => {
    const email = normEmail(data.email);
    const phone = normPhone(data.phone);
    const name = normName(data.name);
    if (!email && !phone && !name) return [];

    // Fetch a small candidate pool then score client-side.
    const { data: rows, error } = await context.supabase
      .from("customers").select("id, name, email, phone").limit(500);
    if (error) throw error;

    const out: DuplicateMatch[] = [];
    for (const r of rows ?? []) {
      const matched: string[] = [];
      let score = 0;
      if (email && normEmail(r.email as string | null) === email) { matched.push("email"); score += 1; }
      if (phone && normPhone(r.phone as string | null) === phone) { matched.push("phone"); score += 0.9; }
      if (name && normName(r.name as string | null) === name) { matched.push("name"); score += 0.6; }
      if (matched.length === 0) continue;
      out.push({
        id: r.id as string,
        name: (r.name as string) ?? "",
        email: (r.email as string) ?? null,
        phone: (r.phone as string) ?? null,
        score: Math.min(1, score),
        matched_on: matched,
      });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 10);
  });

export const createCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    name: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    notes?: string | null;
    on_duplicate: "use_existing" | "create_anyway";
    use_existing_id?: string | null;
    legacy_source_id?: string | null; // for import audit trail
  }) => d)
  .handler(async ({ data, context }) => {
    if (!data.name?.trim()) throw new Error("Name required");

    if (data.on_duplicate === "use_existing") {
      if (!data.use_existing_id) throw new Error("use_existing_id required when on_duplicate=use_existing");
      const { data: row, error } = await context.supabase
        .from("customers").select("id").eq("id", data.use_existing_id).maybeSingle();
      if (error) throw error;
      if (!row) throw new Error("Selected existing customer no longer exists");
      // Audit trail: legacy id linked to the canonical row via metadata edge.
      if (data.legacy_source_id) {
        await context.supabase.from("entity_relationships").upsert({
          from_kind: "customer", from_id: row.id,
          to_kind: "legacy_customer", to_id: row.id, // self-ref carrier; metadata holds slug
          relation: "imported_from_legacy",
          metadata: { legacy_slug: data.legacy_source_id } as never,
          created_by: context.userId,
        } as never, { onConflict: "from_kind,from_id,to_kind,to_id,relation" });
      }
      return { id: row.id as string, created: false };
    }

    // create_anyway path
    const payload: Record<string, unknown> = { name: data.name.trim() };
    const email = normEmail(data.email); if (email) payload.email = email;
    const phone = normPhone(data.phone); if (phone) payload.phone = phone;
    if (data.address) payload.address = data.address;
    if (data.notes) payload.notes = data.notes;
    const { data: row, error } = await context.supabase
      .from("customers").insert(payload as never).select("id").single();
    if (error) throw error;

    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    await adminEmitEvents([{
      name: "customer.created", pillar: "communications",
      cellKind: "customer", cellId: row!.id as string,
      payload: { source: data.legacy_source_id ? "legacy_import" : "manual",
                 legacy_slug: data.legacy_source_id ?? null },
    }], { actorUserId: context.userId });
    return { id: row!.id as string, created: true };
  });

// ---------- properties ----------
export const findPropertyDuplicates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    address_line1: string;
    suburb?: string | null;
    postcode?: string | null;
  }) => d)
  .handler(async ({ data, context }): Promise<DuplicateMatch[]> => {
    const q = (data.address_line1 ?? "").trim();
    if (!q) return [];
    // Use ilike for user-facing suggestions; the DB has a normalized
    // address_hash that resolve_or_create_property_ex uses for exact dedup.
    const { data: rows, error } = await context.supabase
      .from("properties")
      .select("id, address_line1, suburb, postcode")
      .ilike("address_line1", `%${q}%`)
      .limit(20);
    if (error) throw error;
    return (rows ?? []).map((r) => ({
      id: r.id as string,
      name: (r.address_line1 as string) ?? "",
      email: (r.suburb as string) ?? null,
      phone: (r.postcode as string) ?? null,
      score: (r.suburb as string) && data.suburb &&
        (r.suburb as string).toLowerCase() === data.suburb.toLowerCase() ? 0.9 : 0.5,
      matched_on: ["address_line1"],
    }));
  });
