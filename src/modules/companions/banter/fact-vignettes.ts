import type { Vignette, VignetteBite, VignetteLine } from "@/modules/companions/banter/vignettes";

export type MemoryFact = { category: string; fact: string; recorded_by?: string | null };

type FactTemplate = {
  id: string;
  bite: VignetteBite;
  /** `{fact}` is replaced with the remembered line. */
  lines: VignetteLine[];
};

/**
 * Templates the gallery uses to needle you with what Mnemosyne wrote down.
 * One set per fact category; `{fact}` is the recorded line itself.
 */
const templatesByCategory: Record<string, FactTemplate[]> = {
  goal: [
    {
      id: "goal-1",
      bite: 2,
      lines: [
        { speaker: "mnemosyne", text: "It is written: {fact}" },
        { speaker: "seneca", text: "Written, then. And what was done about it today?" },
        { speaker: "diogenes", text: "Nothing. But it was written beautifully." },
      ],
    },
    {
      id: "goal-2",
      bite: 1,
      lines: [
        { speaker: "socrates", text: "You said this: {fact}" },
        { speaker: "socrates", text: "Did you mean it, or did it merely sound correct?" },
        { speaker: "hypatia", text: "Give it a number and we will know by Friday." },
      ],
    },
  ],
  constraint: [
    {
      id: "constraint-1",
      bite: 2,
      lines: [
        { speaker: "mnemosyne", text: "The record says: {fact}" },
        { speaker: "vitruvius", text: "A constraint is not an insult. It is the shape of the work." },
        { speaker: "plato", text: "Unless the constraint is merely a poorly formed definition." },
        { speaker: "diogenes", text: "It is a wall, Plato. Walk into it and find out." },
      ],
    },
    {
      id: "constraint-2",
      bite: 3,
      lines: [
        { speaker: "seneca", text: "Your limit, as recorded: {fact}" },
        { speaker: "chrysippus", text: "If the limit holds, plan within it. If it does not, it was a mood." },
        { speaker: "aristotle", text: "That is the first useful thing you have said." },
        { speaker: "chrysippus", text: "*laughing* Then I shall stop while ahead." },
      ],
    },
  ],
  project: [
    {
      id: "project-1",
      bite: 2,
      lines: [
        { speaker: "mnemosyne", text: "Concerning your work: {fact}" },
        { speaker: "vitruvius", text: "Will it still stand in thirty years, or only until the invoice clears?" },
        { speaker: "diogenes", text: "The invoice. It is always the invoice." },
      ],
    },
  ],
  decision: [
    {
      id: "decision-1",
      bite: 2,
      lines: [
        { speaker: "mnemosyne", text: "You decided: {fact}" },
        { speaker: "aristotle", text: "Then we may measure you against it. That is the price of deciding." },
        { speaker: "oracle", text: "A decision revisited too often was never a decision." },
      ],
    },
  ],
  preference: [
    {
      id: "preference-1",
      bite: 3,
      lines: [
        { speaker: "mnemosyne", text: "Noted preference: {fact}" },
        { speaker: "plato", text: "A preference is a shadow of a principle." },
        { speaker: "diogenes", text: "A preference is what a man does when nobody is grading him." },
        { speaker: "chrysippus", text: "Both true. Neither useful. Excellent work, everyone." },
      ],
    },
  ],
  identity: [
    {
      id: "identity-1",
      bite: 1,
      lines: [
        { speaker: "mnemosyne", text: "I have you down as: {fact}" },
        { speaker: "socrates", text: "And is that who you are, or who you were when you said it?" },
        { speaker: "hypatia", text: "Ask again in a quarter. People drift." },
      ],
    },
  ],
};

function shortFact(fact: string) {
  const trimmed = fact.trim().replace(/\s+/g, " ");
  return trimmed.length > 160 ? `${trimmed.slice(0, 157)}…` : trimmed;
}

/**
 * Turns remembered facts into scripted vignettes so the banter lands on
 * the person's actual goals and constraints rather than only antiquity.
 */
export function buildFactVignettes(facts: MemoryFact[] | null | undefined): Vignette[] {
  const out: Vignette[] = [];

  // The memory read can come back without a facts array (unauthorised or
  // partial response). Absence is treated as "no remembered facts", never as
  // a crash in the hall.
  (facts ?? []).forEach((entry, factIndex) => {
    const templates =
      templatesByCategory[entry.category] ?? templatesByCategory["identity"] ?? [];
    const template = templates[factIndex % Math.max(templates.length, 1)];
    if (!template) return;
    const text = shortFact(entry.fact);
    if (!text) return;

    out.push({
      id: `fact-${factIndex}-${template.id}`,
      bite: template.bite,
      // Everything drawn from the record is, by definition, about the person.
      topics: ["personal"],
      lines: template.lines.map((line) => ({
        speaker: line.speaker,
        text: line.text.replace("{fact}", text),
      })),
    });
  });

  return out;
}
