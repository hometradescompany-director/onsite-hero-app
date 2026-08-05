import {
  getCompanionRecord,
  listCompanionExchanges,
  listCompanionRecords,
} from "@/modules/companions/adapter.functions";
import { portraitByKey } from "@/modules/companions/registry/personas";
import type {
  Companion,
  CompanionContext,
  CompanionExchange,
  CompanionsAdapter,
} from "@/modules/companions/integration";

function withPortrait(record: {
  id: string;
  name: string;
  archetype: string;
  epithet: string;
  portraitKey: string;
  slug: string;
}): Companion {
  const portraitUrl = portraitByKey[record.portraitKey] ?? portraitByKey[record.slug];
  return {
    id: record.id,
    name: record.name,
    archetype: record.archetype,
    epithet: record.epithet,
    ...(portraitUrl ? { portraitUrl } : {}),
  };
}

/**
 * The live adapter, in place of the former `null` stub. Everything it returns
 * comes from the entity register and the steward's own threads — no companion,
 * portrait or line of dialogue is invented here.
 */
export const companionsAdapter: CompanionsAdapter = {
  listCompanions: async (): Promise<Companion[]> => {
    const records = await listCompanionRecords();
    return records.map(withPortrait);
  },

  getCompanion: async (id: string): Promise<Companion | null> => {
    const record = await getCompanionRecord({ data: { id } });
    return record ? withPortrait(record) : null;
  },

  listExchanges: async (
    companionId: string,
    context: CompanionContext,
  ): Promise<CompanionExchange[]> => listCompanionExchanges({ data: { companionId, context } }),
};

export const COMPANIONS_ENABLED = true;
