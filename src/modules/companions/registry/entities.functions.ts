import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isExplicitStaff, STAFF_ONLY_REFUSAL } from "./staff-gate";

type GateContext = {
  userId?: unknown;
  supabase: { rpc: (fn: "is_staff", args: { _user_id: string }) => PromiseLike<unknown> };
};

/** Signed-in staff only; a failed or unclear check refuses before any read. */
async function requireStaffReader(context: GateContext): Promise<void> {
  if (typeof context.userId !== "string" || context.userId.length === 0) throw new Error(STAFF_ONLY_REFUSAL);
  let result: unknown;
  try {
    result = await context.supabase.rpc("is_staff", { _user_id: context.userId });
  } catch {
    throw new Error(STAFF_ONLY_REFUSAL);
  }
  if (!isExplicitStaff(result)) throw new Error(STAFF_ONLY_REFUSAL);
}

export type RegisteredEntity = {
  entityCode: string;
  culture: string;
  tier: string;
  house: string;
  slug: string;
  name: string;
  epithet: string;
  domain: string;
  hail: string;
  opening: string;
  systemPrompt: string;
  portraitKey: string;
};

/**
 * The active entries of the entity register, for signed-in staff only.
 */
export const getActiveEntities = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RegisteredEntity[]> => {
    await requireStaffReader(context as GateContext);
    const { loadActiveEntities } = await import(
      "@/modules/companions/registry/entity-register.server"
    );
    const rows = await loadActiveEntities();
    return rows.map((row) => ({
      entityCode: row.entity_code,
      culture: row.culture,
      tier: row.tier,
      house: row.house,
      slug: row.slug,
      name: row.name,
      epithet: row.epithet,
      domain: row.domain,
      hail: row.hail,
      opening: row.opening,
      systemPrompt: row.system_prompt,
      portraitKey: row.portrait_key ?? row.slug,
    }));
  });

export type EntityPage = {
  rows: RegisteredEntity[];
  total: number;
  page: number;
  pageSize: number;
};

/**
 * One page of the active hall, for signed-in staff only. Held and dormant
 * identities are never returned here.
 */
export const getActiveEntityPage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { page?: number; pageSize?: number } | undefined) => data ?? {})
  .handler(async ({ data, context }): Promise<EntityPage> => {
    await requireStaffReader(context as GateContext);
    const page = Math.max(1, Number(data.page ?? 1));
    const pageSize = Math.min(60, Math.max(1, Number(data.pageSize ?? 20)));
    const { loadActiveEntityPage } = await import(
      "@/modules/companions/registry/entity-register.server"
    );
    const { rows, total } = await loadActiveEntityPage(page, pageSize);
    return {
      page,
      pageSize,
      total,
      rows: rows.map((row) => ({
        entityCode: row.entity_code,
        culture: row.culture,
        tier: row.tier,
        house: row.house,
        slug: row.slug,
        name: row.name,
        epithet: row.epithet,
        domain: row.domain,
        hail: row.hail,
        opening: row.opening,
        systemPrompt: row.system_prompt,
        portraitKey: row.portrait_key ?? row.slug,
      })),
    };
  });
