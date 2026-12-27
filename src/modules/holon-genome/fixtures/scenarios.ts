// Holon Genome — five seeded scenarios. Synthetic fixtures only: no agent,
// person or product is described here, and nothing is read from a clock.

import type { GenomeScenario } from "../replay";
import type { GenomeField } from "../types";

const FIELD: GenomeField = {
  id: "field.lab",
  label: "Laboratory field",
  possibilities: [
    { id: "p.attend", label: "Attend" },
    { id: "p.make", label: "Make" },
    { id: "p.rest", label: "Rest" },
  ],
};

const PROV = ["fixture:holon-genome/v0.1"] as const;
const at = (n: number): string => `2026-12-20T09:00:${String(n).padStart(2, "0")}.000Z`;
const env = (n: number) => ({ eventId: `e${n}`, at: at(n), provenanceRefs: PROV });
const seed = (genomeId: string) => ({ genomeId, field: FIELD, ...env(0) });

const orient = (n: number) =>
  ({
    op: "orient",
    label: "Inherit an orientation",
    input: {
      ...env(n),
      orientationId: `o.${n}`,
      attractor: "toward careful making",
      register: "symbolic",
      standing: "candidate",
      inheritedFromRefs: ["fixture:prior-whole"],
    },
  }) as const;

const allocate = (n: number) =>
  ({
    op: "focus",
    label: "Allocate focus to Make",
    input: { ...env(n), intent: { kind: "allocate", possibilityId: "p.make" } },
  }) as const;

const encounter = (n: number) =>
  ({
    op: "encounter",
    label: "Meet another form",
    input: {
      ...env(n),
      encounterId: `enc.${n}`,
      withRef: "fixture:other-form",
      description: "Two forms work beside each other.",
      relation: "RELATES_TO",
      standing: "provisional",
    },
  }) as const;

const propose = (n: number, proposalId: string, name: string) =>
  ({
    op: "propose",
    label: `Propose the name "${name}"`,
    input: { ...env(n), proposalId, name, proposedByRef: "fixture:witness" },
  }) as const;

export const GENOME_SCENARIOS: readonly GenomeScenario[] = [
  {
    id: "unnamed-orientation",
    title: "Unnamed orientation",
    summary: "An orientation is inherited before any focus. Nothing is named and nothing is met.",
    seed: seed("genome.fixture.1"),
    steps: [
      orient(1),
      {
        op: "orient",
        label: "Inherit a second orientation",
        input: {
          ...env(2),
          orientationId: "o.2",
          attractor: "toward rest after effort",
          register: "metaphorical",
          standing: "candidate",
          inheritedFromRefs: ["fixture:prior-whole"],
        },
      },
    ],
  },
  {
    id: "encounter-without-naming",
    title: "Encounter without naming",
    summary: "Focus is allocated and something is met. A relationship exists; a name does not.",
    seed: seed("genome.fixture.2"),
    steps: [
      orient(1),
      allocate(2),
      encounter(3),
      {
        op: "focus",
        label: "Move focus to Attend",
        input: { ...env(4), intent: { kind: "move", possibilityId: "p.attend" } },
      },
    ],
  },
  {
    id: "name-held",
    title: "A name proposed and held",
    summary: "A name is offered after an encounter and deliberately held, not accepted.",
    seed: seed("genome.fixture.3"),
    steps: [
      orient(1),
      allocate(2),
      encounter(3),
      propose(4, "n.1", "Lantern"),
      {
        op: "resolve",
        label: "Hold the name",
        input: { ...env(5), proposalId: "n.1", disposition: "held" },
      },
    ],
  },
  {
    id: "name-layered",
    title: "A name accepted, then layered",
    summary: "A first name is accepted; a second is layered beside it. Neither erases the other.",
    seed: seed("genome.fixture.4"),
    steps: [
      allocate(1),
      encounter(2),
      propose(3, "n.1", "Lantern"),
      {
        op: "resolve",
        label: "Accept the first name",
        input: { ...env(4), proposalId: "n.1", disposition: "accepted" },
      },
      propose(5, "n.2", "Keeper of the bench"),
      {
        op: "resolve",
        label: "Layer the second name",
        input: { ...env(6), proposalId: "n.2", disposition: "layered" },
      },
    ],
  },
  {
    id: "return-resonance",
    title: "Dissolution and return",
    summary:
      "The form dissolves and returns what it learned. A resonance is recorded; sameness stays unknown.",
    seed: seed("genome.fixture.5"),
    steps: [
      orient(1),
      allocate(2),
      encounter(3),
      propose(4, "n.1", "Lantern"),
      {
        op: "resolve",
        label: "Accept the name",
        input: { ...env(5), proposalId: "n.1", disposition: "accepted" },
      },
      {
        op: "return",
        label: "Dissolve and return inheritance",
        input: {
          ...env(6),
          cause: "dissolution",
          returnsToRef: "fixture:whole",
          inheritance: ["Making goes better beside another form."],
          resonance: {
            withRef: "fixture:later-form",
            note: "A later form shows a similar orientation.",
          },
        },
      },
    ],
  },
];

/** Pinned final digests. A change here means the model or a fixture changed. */
export const SCENARIO_EXPECTED_DIGESTS: Readonly<Record<string, string>> = {
  "unnamed-orientation": "hg1-268777d616e6fc4e",
  "encounter-without-naming": "hg1-fc7c14e06629bc02",
  "name-held": "hg1-234fcbe19e27d2b3",
  "name-layered": "hg1-66fcdb1351eb7b7b",
  "return-resonance": "hg1-6326b4fdbd34b4cf",
};
