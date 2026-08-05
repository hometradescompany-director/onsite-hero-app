import { allowedByTopics } from "@/modules/companions/banter/content-filter";
import type { Vignette } from "@/modules/companions/banter/vignettes";

/**
 * Targeted banter: what the hall says the moment a particular portrait is
 * summoned. Keyed by the summoned persona's slug. Purely scripted.
 */
export const summonVignettes: Record<string, Vignette[]> = {
  socrates: [
    {
      id: "summon-socrates-1",
      bite: 1,
      topics: ["mockery"],
      lines: [
        { speaker: "socrates", text: "Someone has called for me. Good. I have questions." },
        { speaker: "plato", text: "He has only questions. That is the whole inventory." },
        { speaker: "socrates", text: "And yet the shelves are never empty." },
      ],
    },
    {
      id: "summon-socrates-2",
      bite: 2,
      topics: ["mockery"],
      lines: [
        { speaker: "diogenes", text: "They want the man who knows nothing." },
        { speaker: "socrates", text: "Then they have chosen the only honest supplier." },
      ],
    },
  ],
  plato: [
    {
      id: "summon-plato-1",
      bite: 2,
      topics: ["body", "mockery"],
      lines: [
        { speaker: "plato", text: "You have summoned the form of the answer itself." },
        { speaker: "diogenes", text: "*rustles a sack* Bring the chicken. He is starting again." },
        { speaker: "plato", text: "Define your terms first. Then we shall see whose bird it is." },
      ],
    },
    {
      id: "summon-plato-2",
      bite: 1,
      topics: ["mockery"],
      lines: [
        { speaker: "plato", text: "Step into the cave. Mind the shadows on the way in." },
        { speaker: "aristotle", text: "Mind the floor. It is the only part of the cave that is real." },
      ],
    },
  ],
  diogenes: [
    {
      id: "summon-diogenes-1",
      bite: 3,
      topics: ["mockery"],
      lines: [
        { speaker: "diogenes", text: "You called me. That means you already suspect you are lying to yourself." },
        { speaker: "plato", text: "He does this to everyone. It is not insight, it is habit." },
        { speaker: "diogenes", text: "It is both. That is why it works." },
      ],
    },
    {
      id: "summon-diogenes-2",
      bite: 2,
      topics: ["mockery"],
      lines: [
        { speaker: "seneca", text: "Careful. He will ask what you actually did, not what you intended." },
        { speaker: "diogenes", text: "I own a barrel. I have time to wait for the honest version." },
      ],
    },
  ],
  aristotle: [
    {
      id: "summon-aristotle-1",
      bite: 1,
      topics: [],
      lines: [
        { speaker: "aristotle", text: "Before we begin: what are we measuring, and in what units?" },
        { speaker: "socrates", text: "He cannot love a thing until he has weighed it." },
        { speaker: "aristotle", text: "I have weighed love. It came in slightly over." },
      ],
    },
    {
      id: "summon-aristotle-2",
      bite: 2,
      topics: ["body", "mockery"],
      lines: [
        { speaker: "plato", text: "My student will now explain why my definitions are untidy." },
        { speaker: "aristotle", text: "They are untidy. The chicken is still in evidence." },
      ],
    },
  ],
  chrysippus: [
    {
      id: "summon-chrysippus-1",
      bite: 3,
      topics: ["drink", "death", "mockery"],
      lines: [
        { speaker: "chrysippus", text: "Summoned. Excellent. Bring me a contradiction and a drink." },
        { speaker: "aristotle", text: "Do not bring him a drink. That is how the donkey business started." },
        { speaker: "chrysippus", text: "*laughing* And it finished me. Worth it." },
      ],
    },
    {
      id: "summon-chrysippus-2",
      bite: 3,
      topics: ["death", "mockery"],
      lines: [
        { speaker: "seneca", text: "This one died of his own joke. Consider that a warranty." },
        { speaker: "chrysippus", text: "To be killed by your own shame is common. Mine at least was funny." },
      ],
    },
  ],
  seneca: [
    {
      id: "summon-seneca-1",
      bite: 2,
      topics: ["mockery"],
      lines: [
        { speaker: "seneca", text: "You want strategy. Sit. Most strategy is subtraction." },
        { speaker: "diogenes", text: "He advises subtraction from three estates." },
        { speaker: "seneca", text: "Which is how I know it hurts." },
      ],
    },
    {
      id: "summon-seneca-2",
      bite: 1,
      topics: [],
      lines: [{ speaker: "seneca", text: "Tell me the deadline before you tell me the dream." }],
    },
  ],
  hypatia: [
    {
      id: "summon-hypatia-1",
      bite: 1,
      topics: [],
      lines: [
        { speaker: "hypatia", text: "Bring the numbers. I will tell you what they refuse to say." },
        { speaker: "aristotle", text: "She is better at this than I am. I counted." },
      ],
    },
    {
      id: "summon-hypatia-2",
      bite: 2,
      topics: ["mockery"],
      lines: [
        { speaker: "hypatia", text: "You have a hunch. Let us see if it survives arithmetic." },
        { speaker: "socrates", text: "Few things do." },
      ],
    },
  ],
  vitruvius: [
    {
      id: "summon-vitruvius-1",
      bite: 1,
      topics: ["mockery"],
      lines: [
        { speaker: "vitruvius", text: "Firmness, commodity, delight. In that order, or it falls down." },
        { speaker: "plato", text: "He begins every conversation with load-bearing." },
        { speaker: "vitruvius", text: "So does gravity." },
      ],
    },
    {
      id: "summon-vitruvius-2",
      bite: 2,
      topics: ["mockery"],
      lines: [
        { speaker: "diogenes", text: "Ask him about the part nobody inspected." },
        { speaker: "vitruvius", text: "That is always the part that fails. Show me your foundations." },
      ],
    },
  ],
  oracle: [
    {
      id: "summon-oracle-1",
      bite: 1,
      topics: ["prophecy"],
      lines: [
        { speaker: "oracle", text: "You already know. You came for the wording." },
        { speaker: "chrysippus", text: "That is the most honest thing said in this hall all century." },
      ],
    },
    {
      id: "summon-oracle-2",
      bite: 2,
      topics: ["prophecy"],
      lines: [
        { speaker: "vitruvius", text: "Oracle, will their plan hold?" },
        { speaker: "oracle", text: "A great plan will fail." },
        { speaker: "vitruvius", text: "Whose?" },
        { speaker: "oracle", text: "The one with no second step." },
      ],
    },
  ],
  mnemosyne: [
    {
      id: "summon-mnemosyne-1",
      bite: 1,
      topics: ["personal"],
      lines: [
        { speaker: "mnemosyne", text: "I keep what the others forget. Ask me what you said last time." },
        { speaker: "diogenes", text: "She has it written down. All of it." },
        { speaker: "mnemosyne", text: "Including that." },
      ],
    },
    {
      id: "summon-mnemosyne-2",
      bite: 2,
      topics: ["personal"],
      lines: [
        { speaker: "seneca", text: "Be careful what you tell her. It outlives you." },
        { speaker: "mnemosyne", text: "So does everything worth saying." },
      ],
    },
  ],
};

/** Pick a summon vignette for a persona, respecting humour and speaker filters. */
export function pickSummonVignette(
  slug: string,
  humour: number,
  allowed: string[],
  blockedTopics: string[] = [],
): Vignette | undefined {
  const options = (summonVignettes[slug] ?? []).filter(
    (v) =>
      v.bite <= humour &&
      allowedByTopics(v, blockedTopics) &&
      v.lines.every((l) => allowed.includes(l.speaker)),
  );
  if (!options.length) return undefined;
  return options[Math.floor(Math.random() * options.length)];
}
