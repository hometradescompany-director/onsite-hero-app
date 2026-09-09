// The canonical deferred-seed register.
//
// Every entry is derived from a record that already exists at this head. No
// entry asserts a promotion, a merge, or an authorisation. Where a written
// record and the repository disagree, the disagreement is recorded as
// `divergent` and left for a human decision actor.

import { absent, declared } from "../types";
import { ev } from "../subjects";
import type { SeedRecord } from "./types";


export const SEED_REGISTER: SeedRecord[] = [
  {
    id: "seed.threshold-guardian",
    name: "Threshold Guardian",
    aliases: ["threshold-guardian"],
    sourceRecords: [
      ev(
        "e.seed.guardian.hardstop",
        "src/modules/holonarchy/rehearsal/hard-stops.ts",
        "Named in the DEFERRED_SEEDS guard set.",
      ),
      ev(
        "e.seed.guardian.doctrine",
        "mem/features/deferred-atlas-scope.md",
        "Guardian runtime authority recorded as deferred.",
        "declared",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent(
      "never-existed",
      "No Guardian runtime module exists in src/ at this head.",
    ),
    alignment: "aligned_deferred",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed", "No transition has been attempted."),
    notes: "Runtime authority remains deferred by explicit constitutional decision.",
  },
  {
    id: "seed.ethical-review-panel",
    name: "Ethical Review Panel",
    aliases: ["ethical-review-panel"],
    sourceRecords: [
      ev(
        "e.seed.erp.hardstop",
        "src/modules/holonarchy/rehearsal/hard-stops.ts",
        "Named in the DEFERRED_SEEDS guard set.",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent(
      "never-existed",
      "No ethical review runtime exists in src/ at this head.",
    ),
    alignment: "aligned_deferred",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes: "Governance panel remains decoupled and unimplemented.",
  },
  {
    id: "seed.traffic-hub-control",
    name: "Traffic Hub — live control",
    aliases: ["traffic-hub-control"],
    sourceRecords: [
      ev(
        "e.seed.traffic.hardstop",
        "src/modules/holonarchy/rehearsal/hard-stops.ts",
        "Named in the DEFERRED_SEEDS guard set.",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "read_only_projection",
    observedImplementation: absent(
      "never-existed",
      "Observation-only surfaces exist; no live control path was found.",
    ),
    alignment: "aligned_deferred",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes: "Maps/Traffic remain observation-first. Live control is not authorised.",
  },
  {
    id: "seed.diamond-runtime-expansion",
    name: "Diamond — runtime expansion",
    aliases: ["diamond-runtime-expansion"],
    sourceRecords: [
      ev(
        "e.seed.diamond.hardstop",
        "src/modules/holonarchy/rehearsal/hard-stops.ts",
        "Named in the DEFERRED_SEEDS guard set.",
      ),
      ev(
        "e.seed.diamond.mem",
        "mem/index.md:53",
        "States Diamond is a deferred seed only, with no implementation.",
        "declared",
      ),
      ev(
        "e.seed.diamond.feature",
        "mem/features/diamond-security-seed.md",
        "Bounded defensive security specialisation, seeded.",
        "declared",
      ),
      ev(
        "e.seed.diamond.correction",
        "src/modules/holonarchy/seeds/promotions.ts#PROM-DIAMOND-IFACE-2026-09-09",
        "Corrective receipt re-attributing the bounded interface to its own identity and returning runtime expansion to deferred.",
        "declared",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent(
      "not-yet-declared",
      "The observed src/modules/diamond/ code is the bounded interface, recorded under seed.diamond-bounded-interface. No runtime expansion beyond that bounded scope was observed.",
    ),
    alignment: "aligned_deferred",
    predecessor: absent("not-yet-declared"),
    successor: declared("seed.diamond-bounded-interface", {
      source: "src/modules/holonarchy/seeds/promotions.ts#PROM-DIAMOND-IFACE-2026-09-09",
      confidence: "declared",
      at: "2026-09-09",
    }),
    transitionReceipt: absent(
      "not-yet-declared",
      "PROM-DIAMOND-2026-09-08 is preserved as history but authorises the bounded interface, not runtime expansion.",
    ),
    notes:
      "Runtime, commercial, permission, spending, Guardian and agentic expansion of Diamond remain deferred by the 2026-09-09 correction.",
  },
  {
    id: "seed.diamond-bounded-interface",
    name: "Diamond — bounded Atlas interface (authorised preview)",
    aliases: ["diamond-bounded-interface", "diamond"],
    sourceRecords: [
      ev(
        "e.seed.diamond-iface.module",
        "src/modules/diamond/",
        "Bounded defensive security module with attestation, authorised targets and recorded refusals.",
      ),
      ev(
        "e.seed.diamond-iface.route",
        "src/routes/_app.more.diamond.tsx",
        "A live console, operator, notifications and report surface renders inside Atlas.",
      ),
      ev(
        "e.seed.diamond-iface.receipt",
        "src/modules/holonarchy/seeds/promotions.ts#PROM-DIAMOND-IFACE-2026-09-09",
        "Human-authored corrective receipt authorising this identity as preview functionality.",
        "declared",
      ),
    ],
    standing: "provisional",
    runtimeCeiling: "bounded_implementation",
    observedImplementation: declared("src/modules/diamond/", {
      source: "src/modules/diamond/",
      confidence: "observed",
      at: "2026-09-09",
    }),
    alignment: "aligned_implemented",
    predecessor: declared("seed.diamond-runtime-expansion", {
      source: "src/modules/holonarchy/seeds/promotions.ts#PROM-DIAMOND-IFACE-2026-09-09",
      confidence: "declared",
      at: "2026-09-09",
    }),
    successor: absent("not-yet-declared"),
    transitionReceipt: declared("PROM-DIAMOND-IFACE-2026-09-09", {
      source: "src/modules/holonarchy/seeds/promotions.ts",
      confidence: "observed",
      at: "2026-09-09",
    }),
    notes:
      "Authorised preview functionality at the existing bounded defensive scope. Standing is provisional, not established: the interface is authorised to render and act within that scope only. No runtime, commercial, permission, spending, Guardian or agentic widening is granted.",
  },

  {
    id: "seed.wearable-hud",
    name: "Wearable / HUD projection",
    aliases: ["wearable-hud", "eyes-hud"],
    sourceRecords: [
      ev(
        "e.seed.hud.feature",
        "mem/features/deferred-wearable-hud.md",
        "Recorded as a deferred seed with display-only constraints.",
        "declared",
      ),
      ev(
        "e.seed.hud.route",
        "src/routes/_app.more.eyes-hud.tsx",
        "A live route renders the HUD surface.",
      ),
      ev(
        "e.seed.hud.tests",
        "src/modules/eyes/__tests__/eyes-hud.test.ts",
        "Tests cover the HUD module.",
      ),
    ],
    standing: "established",
    runtimeCeiling: "read_only_projection",
    observedImplementation: declared("src/routes/_app.more.eyes-hud.tsx", {
      source: "src/routes/_app.more.eyes-hud.tsx",
      confidence: "observed",
      at: "2026-09-08",
    }),
    alignment: "aligned_implemented",
    predecessor: absent("not-yet-declared"),
    successor: declared("seed.wearable-hud-ar", {
      source: "src/modules/holonarchy/seeds/promotions.ts",
      confidence: "declared",
      at: "2026-09-08",
    }),
    transitionReceipt: declared("PROM-HUD-2026-09-08", {
      source: "src/modules/holonarchy/seeds/promotions.ts",
      confidence: "observed",
      at: "2026-09-08",
    }),
    notes:
      "Promoted by human authorisation on 2026-09-08 to a rendered read-only interface with explicit desktop and mobile device views. Display-only, 2D, human-confirmed handoff, no recognition or hidden capture. The AR glasses embodiment is a separate deferred successor seed.",
  },
  {
    id: "seed.wearable-hud-ar",
    name: "Wearable HUD — AR glasses embodiment",
    aliases: ["wearable-hud-ar", "eyes-hud-ar"],
    sourceRecords: [
      ev(
        "e.seed.hud.ar.receipt",
        "src/modules/holonarchy/seeds/promotions.ts",
        "PROM-HUD-2026-09-08 explicitly withholds the AR / glasses embodiment.",
        "declared",
      ),
      ev(
        "e.seed.hud.ar.feature",
        "mem/features/deferred-wearable-hud.md",
        "Spatial rendering, anchors, cameras and glasses SDKs recorded as deferred.",
        "declared",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent(
      "never-existed",
      "No AR, spatial, camera or glasses SDK code exists in src/ at this head.",
    ),
    alignment: "aligned_deferred",
    predecessor: declared("seed.wearable-hud", {
      source: "src/modules/holonarchy/seeds/promotions.ts",
      confidence: "declared",
      at: "2026-09-08",
    }),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed", "No transition has been attempted."),
    notes:
      "Listed in the interface as coming soon. Deferred: no hardware, no camera, no recognition, no tracking, no capture. Display-only remains the ceiling for any future embodiment.",
  },
  {
    id: "seed.atlas-knowledge-contract",
    name: "Atlas Knowledge Contract",
    aliases: ["atlas-knowledge-contract"],
    sourceRecords: [
      ev(
        "e.seed.knowledge.feature",
        "mem/features/atlas-knowledge-contract.md",
        "Recorded seed boundary.",
        "declared",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "inspection_only",
    observedImplementation: absent("status-unknown", "No dedicated runtime module was identified."),
    alignment: "unknown",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes: "Boundary recorded; alignment not established at this head.",
  },
  {
    id: "seed.deferred-atlas-scope",
    name: "Deferred Atlas scope",
    aliases: ["deferred-atlas-scope"],
    sourceRecords: [
      ev("e.seed.scope.feature", "mem/features/deferred-atlas-scope.md", "Scope boundaries held deferred.", "declared"),
    ],
    standing: "deferred",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent("never-existed"),
    alignment: "aligned_deferred",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes: "Umbrella record for scope explicitly held back.",
  },
  {
    id: "seed.mythic-senate",
    name: "Mythic Senate",
    aliases: ["mythic-senate"],
    sourceRecords: [
      ev("e.seed.senate.feature", "mem/features/mythic-senate.md", "Seed record.", "declared"),
    ],
    standing: "deferred",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent("status-unknown"),
    alignment: "unknown",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes: "Explicitly excluded from authority by prior decision.",
  },
  {
    id: "seed.skill-garden",
    name: "Skill Garden",
    aliases: ["skill-garden"],
    sourceRecords: [
      ev("e.seed.garden.feature", "mem/features/skill-garden.md", "Seed record.", "declared"),
    ],
    standing: "deferred",
    runtimeCeiling: "inspection_only",
    observedImplementation: absent("status-unknown"),
    alignment: "unknown",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes: "Skill tooling seed; alignment not established at this head.",
  },
];

export function seedById(id: string): SeedRecord | undefined {
  return SEED_REGISTER.find((s) => s.id === id);
}

export function seedByAlias(alias: string): SeedRecord | undefined {
  return SEED_REGISTER.find((s) => s.aliases.includes(alias));
}

export function divergentSeeds(): SeedRecord[] {
  return SEED_REGISTER.filter((s) => s.alignment === "divergent");
}
