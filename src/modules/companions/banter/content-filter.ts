import type { Vignette } from "@/modules/companions/banter/vignettes";

/** Subject matter a scripted joke can touch. Used for opt-in content levels. */
export type VignetteTopic =
  | "mockery"
  | "death"
  | "drink"
  | "body"
  | "prophecy"
  | "personal";

export const topicOrder: VignetteTopic[] = [
  "mockery",
  "death",
  "drink",
  "body",
  "prophecy",
  "personal",
];

export const topicLabels: Record<VignetteTopic, string> = {
  mockery: "Personal mockery",
  death: "Death and mortality",
  drink: "Wine and excess",
  body: "Bodily and crude",
  prophecy: "Prophecy and fate",
  personal: "Jokes about your own record",
};

export const topicDescriptions: Record<VignetteTopic, string> = {
  mockery: "Philosophers insulting each other by name.",
  death: "How each of them died, usually badly.",
  drink: "Wine, figs, and poor decisions.",
  body: "Plucked chickens, bare feet, barrels.",
  prophecy: "Oracular doom, fate, omens.",
  personal: "Banter that quotes what Mnemosyne recorded about you.",
};

/** Named content levels: presets over the per-topic switches. */
export type ContentLevel = "gentle" | "standard" | "unfiltered" | "custom";

export const contentLevelLabels: Record<ContentLevel, string> = {
  gentle: "Gentle",
  standard: "Standard",
  unfiltered: "Unfiltered",
  custom: "Custom",
};

export const contentLevelDescriptions: Record<ContentLevel, string> = {
  gentle: "Dry wit only. No insults, no deathbeds, nothing about you.",
  standard: "Teasing and mortality jokes, but nothing crude.",
  unfiltered: "Everything the hall has to offer.",
  custom: "Your own selection of subjects.",
};

/** Topics blocked by each preset. */
export const contentLevelBlocked: Record<
  Exclude<ContentLevel, "custom">,
  VignetteTopic[]
> = {
  gentle: ["mockery", "death", "drink", "body", "personal"],
  standard: ["body"],
  unfiltered: [],
};

/** Highest bite each preset permits, applied as a ceiling on the humour slider. */
export const contentLevelBiteCeiling: Record<Exclude<ContentLevel, "custom">, 1 | 2 | 3> = {
  gentle: 1,
  standard: 2,
  unfiltered: 3,
};

export function levelForBlocked(blocked: string[]): ContentLevel {
  const same = (a: string[], b: string[]) =>
    a.length === b.length && a.every((t) => b.includes(t));
  for (const level of ["gentle", "standard", "unfiltered"] as const) {
    if (same(contentLevelBlocked[level], blocked)) return level;
  }
  return "custom";
}

/**
 * True when a vignette is allowed under the current appropriateness settings:
 * every topic it touches must be permitted.
 */
export function allowedByTopics(vignette: Vignette, blocked: string[]): boolean {
  const topics = vignette.topics ?? [];
  return topics.every((topic) => !blocked.includes(topic));
}
