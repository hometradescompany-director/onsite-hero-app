// Companions — the integration contract between Atlas and the Mythic
// philosopher framework. The framework is now transplanted: the register owns
// the words, the bundle owns the paint, and Atlas owns the context.

export type CompanionArchetype = string;

/** The shape Atlas expects from the Mythic registry. */
export type Companion = {
  /** Stable register address, e.g. HEL-HIS-000001. */
  id: string;
  name: string;
  archetype: CompanionArchetype;
  portraitUrl?: string;
  /** Short identity line, authored in the register — never generated. */
  epithet?: string;
};

export type CompanionExchange = {
  id: string;
  at: string;
  role: "companion" | "steward";
  body: string;
};

/** Where in Atlas a companion was consulted from (job / property / customer). */
export type CompanionContext = { kind: string; id: string } | null;

export type CompanionsAdapter = {
  listCompanions: () => Promise<Companion[]>;
  getCompanion: (id: string) => Promise<Companion | null>;
  listExchanges: (
    companionId: string,
    context: CompanionContext,
  ) => Promise<CompanionExchange[]>;
};

/** What the Mythic project handed over, now living in this repository. */
export const MYTHIC_INTEGRATION_MANIFEST = [
  "Route/component tree: src/modules/companions/components/*, mounted by /atlas/companions.",
  "Registry schema: public.entity_register (culture, tier, house, entity_code, slug, prompts).",
  "Memory schema: public.persona_threads (context-scoped), public.persona_messages, public.user_facts.",
  "Data client: src/modules/companions/adapter.ts (listCompanions / getCompanion / listExchanges).",
  "Permissions: active register rows are public read; every exchange and fact is RLS-scoped to auth.uid().",
  "Portraits: src/modules/companions/assets/portraits/*.jpg — generated for this framework, no third-party rights.",
  "Interaction model: summon a companion, converse via /api/chat, scripted banter layer alongside.",
] as const;

export { companionsAdapter, COMPANIONS_ENABLED } from "@/modules/companions/adapter";
