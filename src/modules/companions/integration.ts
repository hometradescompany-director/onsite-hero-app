// Companions — integration boundary for the external Mythic philosopher framework.
//
// NOTHING here invents philosophers, personas, portraits, doctrine or
// conversations. The Mythic framework is NOT present in this repository
// (verified by full-text search of src/, mem/ and .lovable/). Until it is
// transplanted from its own project, this module exposes only the adapter
// contract the real framework must satisfy.

export type CompanionArchetype = string;

/** The shape Atlas expects from the real Mythic registry. */
export type Companion = {
  id: string;
  name: string;
  archetype: CompanionArchetype;
  portraitUrl?: string;
  /** Short identity line, authored in the Mythic project — never generated here. */
  epithet?: string;
};

export type CompanionsAdapter = {
  /** Council / gallery overview. */
  listCompanions: () => Promise<Companion[]>;
  /** Focus state for a single philosopher. */
  getCompanion: (id: string) => Promise<Companion | null>;
  /** Guidance or conversation history, scoped to the caller and Atlas context. */
  listExchanges: (companionId: string, context: { kind: string; id: string } | null) => Promise<
    Array<{ id: string; at: string; role: "companion" | "steward"; body: string }>
  >;
};

/** No adapter is registered until the Mythic framework is imported. */
export const companionsAdapter: CompanionsAdapter | null = null;

/**
 * Companions is a primary lens, but a dead lens is worse than a hidden one.
 * It is navigable in development (so the boundary stays visible to us) and
 * hidden in production until the real registry lands.
 */
export const COMPANIONS_ENABLED = import.meta.env.DEV;

/** What the external Mythic project must hand over for integration. */
export const MYTHIC_INTEGRATION_REQUIREMENTS = [
  "Route/component tree for the philosopher gallery and focus state.",
  "Registry schema: philosophers, archetypes, portraits, exchanges/history.",
  "A data client exposing listCompanions / getCompanion / listExchanges.",
  "Permission model for who may read a companion and its exchanges.",
  "Portrait assets and their licensing/provenance.",
  "The interaction model (guidance, dialogue, challenge) as implemented.",
] as const;
