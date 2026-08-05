export type VignetteLine = { speaker: string; text: string };
/** 1 = dry wit, 2 = teasing, 3 = full roast. */
export type VignetteBite = 1 | 2 | 3;
/** Subject matter tags, used by the appropriateness filter. */
export type VignetteTopic =
  | "mockery"
  | "death"
  | "drink"
  | "body"
  | "prophecy"
  | "personal";
export type Vignette = {
  id: string;
  bite: VignetteBite;
  /** Subjects this exchange touches. Untagged vignettes are always safe. */
  topics?: VignetteTopic[];
  lines: VignetteLine[];
};

/**
 * Scripted exchanges the gallery "overhears". Purely decorative humour —
 * no model call, no persistence.
 */
export const vignettes: Vignette[] = [
  {
    id: "featherless-biped",
    bite: 2,
    topics: ["body"],
    lines: [
      { speaker: "plato", text: "Man is a featherless biped." },
      { speaker: "diogenes", text: "*produces a plucked chicken* Behold — a man." },
      { speaker: "plato", text: "...with broad, flat nails." },
      { speaker: "chrysippus", text: "The amendment is admissible. Barely." },
    ],
  },
  {
    id: "donkey-wine",
    bite: 3,
    topics: ["death", "drink", "mockery"],
    lines: [
      {
        speaker: "aristotle",
        text: "Chrysippus, you were killed by your own joke. A donkey ate figs and you laughed until you died.",
      },
      { speaker: "chrysippus", text: "I gave it wine to wash them down. That was the funny part." },
      { speaker: "aristotle", text: "That is the part that killed you." },
      { speaker: "chrysippus", text: "Then it worked. *still laughing*" },
    ],
  },
  {
    id: "barrel-economics",
    bite: 2,
    topics: ["mockery"],
    lines: [
      { speaker: "seneca", text: "I advise moderation while owning several estates." },
      { speaker: "diogenes", text: "I own a barrel and a chicken. Guess which of us sleeps." },
      { speaker: "seneca", text: "The chicken, I imagine. It has seen things." },
    ],
  },
  {
    id: "measure-it",
    bite: 1,
    lines: [
      { speaker: "socrates", text: "What is justice?" },
      { speaker: "aristotle", text: "Whatever it is, we should first count it." },
      { speaker: "hypatia", text: "You cannot count it. You can only count what people do about it." },
      { speaker: "socrates", text: "Good. Now I know less, but more precisely." },
    ],
  },
  {
    id: "forecast",
    bite: 1,
    topics: ["prophecy"],
    lines: [
      { speaker: "vitruvius", text: "Oracle. Will the foundation hold?" },
      { speaker: "oracle", text: "A great structure will fall." },
      { speaker: "vitruvius", text: "Which one?" },
      { speaker: "oracle", text: "The one nobody inspected." },
      { speaker: "mnemosyne", text: "I have written that down. Again." },
    ],
  },
  {
    id: "plucked-again",
    bite: 2,
    topics: ["body", "mockery"],
    lines: [
      { speaker: "aristotle", text: "Plato, your definition has been holding a chicken for two thousand years." },
      { speaker: "plato", text: "I amended it." },
      { speaker: "diogenes", text: "You amended it *after* I plucked it. That is not philosophy, that is repair work." },
      { speaker: "vitruvius", text: "Repair work is honourable. Badly specified work is not." },
    ],
  },
  {
    id: "chrysippus-roast",
    bite: 3,
    topics: ["death", "mockery"],
    lines: [
      { speaker: "aristotle", text: "Chrysippus, a man who dies laughing has no continence of the soul." },
      { speaker: "chrysippus", text: "A man who dies of gravity has no sense of humour." },
      { speaker: "seneca", text: "One of you was murdered by an emperor. The other by a donkey." },
      { speaker: "chrysippus", text: "*wheezing* And only one of us enjoyed it." },
    ],
  },
  {
    id: "shame-death",
    bite: 3,
    topics: ["death", "mockery"],
    lines: [
      { speaker: "diogenes", text: "They say shame can kill a man." },
      { speaker: "chrysippus", text: "Then I am immortal." },
      { speaker: "plato", text: "That is not a proof." },
      { speaker: "chrysippus", text: "It is a proof I am still here and the chicken is not." },
    ],
  },
  {
    id: "syllogism-chicken",
    bite: 2,
    topics: ["mockery"],
    lines: [
      { speaker: "chrysippus", text: "If it is a man, it is featherless. It is featherless. Therefore—" },
      { speaker: "aristotle", text: "Therefore nothing. You have affirmed the consequent." },
      { speaker: "chrysippus", text: "I know. I wanted to see who was awake." },
      { speaker: "diogenes", text: "The chicken was awake. The chicken is always awake." },
    ],
  },
  {
    id: "definitions-2",
    bite: 2,
    topics: ["body", "mockery"],
    lines: [
      { speaker: "diogenes", text: "Plato, define 'process'." },
      { speaker: "plato", text: "A form participated in by successive actions toward an end." },
      { speaker: "diogenes", text: "So — a chicken, walking." },
      { speaker: "chrysippus", text: "*laughing* Formally, he is not wrong." },
    ],
  },
  {
    id: "memory",
    bite: 1,
    lines: [
      { speaker: "mnemosyne", text: "The apprentice will ask this same question in four years." },
      { speaker: "seneca", text: "Then answer it once, in writing, and be free of it." },
      { speaker: "mnemosyne", text: "That is the only advice of yours I have ever kept." },
    ],
  },
];
