import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

export type EntityRow = {
  entity_code: string;
  culture: string;
  tier: string;
  house: string;
  slug: string;
  name: string;
  epithet: string;
  domain: string;
  hail: string;
  opening: string;
  system_prompt: string;
  portrait_key: string | null;
  sort_order: number;
};

const COLUMNS =
  "entity_code, culture, tier, house, slug, name, epithet, domain, hail, opening, system_prompt, portrait_key, sort_order";

/** Publishable-key client: the register's active rows are public by policy. */
function registerClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

/** Every identity currently hanging in the hall, in wall order. */
export async function loadActiveEntities(): Promise<EntityRow[]> {
  const { data, error } = await registerClient()
    .from("entity_register")
    .select(COLUMNS)
    .eq("status", "active")
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as EntityRow[];
}

/** One identity by its slug, or null when it is not active. */
export async function loadEntityBySlug(slug: string): Promise<EntityRow | null> {
  const { data, error } = await registerClient()
    .from("entity_register")
    .select(COLUMNS)
    .eq("status", "active")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as EntityRow | null) ?? null;
}
