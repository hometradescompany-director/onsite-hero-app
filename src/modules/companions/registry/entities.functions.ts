import { createServerFn } from "@tanstack/react-start";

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
 * The active entries of the entity register. Public by policy: the hall is
 * readable before anyone signs in.
 */
export const getActiveEntities = createServerFn({ method: "GET" }).handler(
  async (): Promise<RegisteredEntity[]> => {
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
  },
);

export type EntityPage = {
  rows: RegisteredEntity[];
  total: number;
  page: number;
  pageSize: number;
};

/**
 * One page of the active hall. Public by policy — held and dormant identities
 * are never returned here.
 */
export const getActiveEntityPage = createServerFn({ method: "GET" })
  .inputValidator((data: { page?: number; pageSize?: number } | undefined) => data ?? {})
  .handler(async ({ data }): Promise<EntityPage> => {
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
