// Incubation Protocol v1.0 — the declared state.
//
// This file is the declaration, not a table. It is edited deliberately, the
// same way a doctrine article is, and reviewed by a human. Nothing mutates it
// at runtime: a posture that a machine can silently flip is not a posture.

import type { IncubationState } from "./types";

export const INCUBATION_STATE: IncubationState = {
  posture: "incubation",
  declaredAt: "2026-08-05",

  activeTriggers: [
    {
      id: "abstraction_replacement",
      note: "Console replaced the earlier Workspace and Pillar surfaces; Atlas then absorbed Hub, Map and Cosmos as lenses of one shell.",
    },
    {
      id: "naming_collision",
      note: '"Incubation" meant both this protocol and the hub candidate ladder; "Steward" means both the pillar and the research module.',
    },
    {
      id: "fundamental_or_transitional_unknown",
      note: "C17 (Recursive Auditability) is held, not ratified — it has not yet cleared the Five-Gate Gauntlet.",
    },
  ],

  exitCriteria: [
    {
      id: "terminology_inevitable",
      claim: "Terminology feels inevitable.",
      satisfied: false,
      evidence:
        "Two live collisions remain (incubation, steward). The candidate-ladder rename is the first half of resolving them.",
    },
    {
      id: "responsibilities_obvious",
      claim: "Responsibilities are obvious.",
      satisfied: true,
      evidence:
        "Every module carries a DOCTRINE.md answering owns/knows/emits/maintains; registry duties are scored in the Registry Console.",
    },
    {
      id: "boundaries_stable",
      claim: "Boundaries are stable across multiple discussions.",
      satisfied: false,
      evidence:
        "The Atlas shell consolidated four surfaces in the most recent pass; the boundary has not yet survived a further session unchanged.",
    },
    {
      id: "implementation_emerges",
      claim: "Implementation details emerge from doctrine on their own.",
      satisfied: true,
      evidence:
        "Heartbeat generalisation was derived from KERNEL §10 and C17 without new invention — the ladder already existed and only needed lifting.",
    },
    {
      id: "independent_convergence",
      claim: "Independent intelligences converge on similar conclusions.",
      satisfied: false,
      evidence: "No independent rediscovery has been recorded against the current spine.",
    },
  ],
};
