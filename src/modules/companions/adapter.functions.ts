import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type CompanionRecord = {
  id: string;
  slug: string;
  name: string;
  archetype: string;
  epithet: string;
  portraitKey: string;
};

export type ExchangeRecord = {
  id: string;
  at: string;
  role: "companion" | "steward";
  body: string;
};

/** Every companion currently hanging in the hall. Public by register policy. */
export const listCompanionRecords = createServerFn({ method: "GET" }).handler(
  async (): Promise<CompanionRecord[]> => {
    const { loadActiveEntities } = await import(
      "@/modules/companions/registry/entity-register.server"
    );
    const rows = await loadActiveEntities();
    return rows.map((row) => ({
      id: row.entity_code,
      slug: row.slug,
      name: row.name,
      // Atlas archetype = the register's house (philosophers, memory, craft…).
      archetype: row.house,
      epithet: row.epithet,
      portraitKey: row.portrait_key ?? row.slug,
    }));
  },
);

/** One companion, addressed by entity code or slug. */
export const getCompanionRecord = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => {
    if (!data || typeof data.id !== "string" || !data.id) throw new Error("id is required");
    return { id: data.id };
  })
  .handler(async ({ data }): Promise<CompanionRecord | null> => {
    const { loadActiveEntities } = await import(
      "@/modules/companions/registry/entity-register.server"
    );
    const rows = await loadActiveEntities();
    const row = rows.find((r) => r.entity_code === data.id || r.slug === data.id);
    if (!row) return null;
    return {
      id: row.entity_code,
      slug: row.slug,
      name: row.name,
      archetype: row.house,
      epithet: row.epithet,
      portraitKey: row.portrait_key ?? row.slug,
    };
  });

/**
 * The steward's conversation with one companion, in one Atlas context.
 * RLS-scoped: a caller only ever sees their own exchanges.
 */
export const listCompanionExchanges = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { companionId: string; context?: { kind: string; id: string } | null }) => {
    if (!data || typeof data.companionId !== "string" || !data.companionId) {
      throw new Error("companionId is required");
    }
    return { companionId: data.companionId, context: data.context ?? null };
  })
  .handler(async ({ data, context }): Promise<ExchangeRecord[]> => {
    const { loadActiveEntities } = await import(
      "@/modules/companions/registry/entity-register.server"
    );
    const { ensureThread, loadThreadMessages } = await import(
      "@/modules/companions/memory/memory.server"
    );

    const rows = await loadActiveEntities();
    const entity = rows.find(
      (r) => r.entity_code === data.companionId || r.slug === data.companionId,
    );
    if (!entity) return [];

    const threadId = await ensureThread(
      context.supabase,
      context.userId,
      entity.slug,
      data.context,
    );
    if (!threadId) return [];

    const messages = await loadThreadMessages(context.supabase, context.userId, threadId);
    return messages
      .map((message, index) => ({
        id: message.id ?? `${threadId}-${index}`,
        at: new Date().toISOString(),
        role: (message.role === "user" ? "steward" : "companion") as "steward" | "companion",
        body: message.parts
          .map((part) => (part.type === "text" ? part.text : ""))
          .join("")
          .trim(),
      }))
      .filter((exchange) => exchange.body.length > 0);
  });
