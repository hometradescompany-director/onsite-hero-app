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
    sourceRecords: [],
    standing: "unresolved_but_guarded",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent(
      "never-existed",
      "No ethical review runtime exists in src/ at this head.",
    ),
    alignment: "unknown",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes:
      "Provenance cleanup: no independent doctrine, decision, historical note, ledger entry or provenance source establishes deferred standing. The standing is unresolved, remains fail-closed, and grants no activation or authority.",
  },
  {
    id: "seed.traffic-hub-control",
    name: "Traffic Hub — live control",
    aliases: ["traffic-hub-control"],
    sourceRecords: [],
    standing: "unresolved_but_guarded",
    runtimeCeiling: "read_only_projection",
    observedImplementation: absent(
      "never-existed",
      "Observation-only surfaces exist; no live control path was found.",
    ),
    alignment: "unknown",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes:
      "Provenance cleanup: the planned Traffic Hub declaration distinguishes observation from a separately approvable live-control proposal, but no independent doctrine, decision, historical note, ledger entry or provenance source establishes deferred standing for live control. Standing is unresolved and remains fail-closed; observation-only surfaces gain no control authority.",
  },
  {
    id: "seed.diamond-runtime-expansion",
    name: "Diamond — runtime expansion",
    aliases: ["diamond-runtime-expansion"],
    sourceRecords: [
      ev(
        "e.seed.diamond.mem",
        "mem/index.md:53",
        "States Diamond is a deferred seed only, with no implementation.",
        "declared",
      ),
      ev(
        "e.seed.diamond.feature",
        "mem/features/diamond-security-seed.md",
        "Original 2026-08-08 seed: bounded defensive security specialisation, deferred. Preserved verbatim; its append-only 2026-08-25 transition records the bounded implementation only.",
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
    predecessor: declared("seed.diamond-bounded-interface", {
      source: "src/modules/holonarchy/seeds/promotions.ts#PROM-DIAMOND-IFACE-2026-09-09",
      confidence: "declared",
      at: "2026-09-09",
    }),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent(
      "not-yet-declared",
      "PROM-DIAMOND-2026-09-08 is preserved as history but authorises the bounded interface, not runtime expansion.",
    ),
    notes:
      "Successor of the bounded interface. Covers what remains explicitly deferred: authenticated testing, third-party targets, any probe tier above simulated_exploit, autonomous scheduling, and comparable future runtime, commercial, permission, spending, Guardian or agentic expansion.",
  },
  {
    id: "seed.diamond-bounded-interface",
    name: "Diamond — bounded Atlas interface",
    aliases: ["diamond-bounded-interface", "diamond"],
    sourceRecords: [
      ev(
        "e.seed.diamond-iface.module",
        "src/modules/diamond/",
        "Bounded defensive security module with attestation, authorised targets, MAX_PERMITTED_TIER = simulated_exploit and recorded refusals.",
      ),
      ev(
        "e.seed.diamond-iface.doctrine",
        "src/modules/diamond/DOCTRINE.md",
        "Declares the bounded ceiling and categorical refusals in repository evidence.",
      ),
      ev(
        "e.seed.diamond-iface.route",
        "src/routes/_app.more.diamond.tsx",
        "A live console, operator, notifications and report surface renders inside Atlas.",
      ),
      ev(
        "e.seed.diamond-iface.transition",
        "mem/features/diamond-security-seed.md#state-transition-2026-08-25",
        "Append-only state transition recording seed → bounded implementation without rewriting the 2026-08-08 deferral.",
        "declared",
      ),
      ev(
        "e.seed.diamond-iface.receipt",
        "src/modules/holonarchy/seeds/promotions.ts#PROM-DIAMOND-IFACE-2026-09-09",
        "Human-authored corrective receipt authorising this identity.",
        "declared",
      ),
    ],
    standing: "established",
    runtimeCeiling: "bounded_implementation",
    observedImplementation: declared("src/modules/diamond/", {
      source: "src/modules/diamond/",
      confidence: "observed",
      at: "2026-09-09",
    }),
    alignment: "aligned_implemented",
    predecessor: absent(
      "not-yet-declared",
      "Descends from the 2026-08-08 Diamond security seed, which remains preserved as history rather than as a distinct register identity.",
    ),
    successor: declared("seed.diamond-runtime-expansion", {
      source: "src/modules/holonarchy/seeds/promotions.ts#PROM-DIAMOND-IFACE-2026-09-09",
      confidence: "declared",
      at: "2026-09-09",
    }),
    transitionReceipt: declared("PROM-DIAMOND-IFACE-2026-09-09", {
      source: "src/modules/holonarchy/seeds/promotions.ts",
      confidence: "observed",
      at: "2026-09-09",
    }),
    notes:
      "Established: the bounded implementation exists under src/modules/diamond/ with its ceiling and refusals intact. It is not deferred and must not be guarded as deferred merely because the original Diamond seed was. No runtime, commercial, permission, spending, Guardian or agentic widening is granted; that is the successor seed.",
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
      ev(
        "e.seed.knowledge.contract",
        "src/contracts/atlas-knowledge/v1/index.ts",
        "Observed versioned atlas-knowledge/v1 contract.",
      ),
      ev(
        "e.seed.knowledge.module",
        "src/modules/knowledge/",
        "Observed governed knowledge projection implementation.",
      ),
      ev(
        "e.seed.knowledge.route",
        "src/routes/api/public/v1/knowledge.ts",
        "Observed bounded public knowledge endpoint.",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "inspection_only",
    observedImplementation: declared("src/contracts/atlas-knowledge/v1 + src/modules/knowledge", {
      source: "src/contracts/atlas-knowledge/v1/index.ts",
      confidence: "observed",
      at: "2026-09-15",
    }),
    alignment: "divergent",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent(
      "not-yet-declared",
      "Implementation is observed, but no human transition receipt promoting this seed identity was found.",
    ),
    notes:
      "The previous register entry was stale: atlas-knowledge/v1 and its governed projection exist. Code presence does not promote the seed. Standing remains deferred until a human decision reconciles the implementation with the recorded ceiling.",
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
      ev(
        "e.seed.garden.external-foundry",
        "https://github.com/hometradescompany-director/skills-foundry/blob/main/README.md",
        "Skills Foundry now implements harvesting, authoring, validation, versioning, testing and export of reusable Skills. Functional overlap is observed; identity equivalence is not inferred.",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "inspection_only",
    observedImplementation: absent(
      "status-unknown",
      "Skills Foundry is a strong candidate embodiment of the Skill Garden idea, but no transition establishes that it is the same seed identity or its authorised successor.",
    ),
    alignment: "unknown",
    predecessor: absent("not-yet-declared"),
    successor: absent(
      "not-yet-declared",
      "Possible relationship to hometradescompany-director/skills-foundry requires an explicit reconciliation decision.",
    ),
    transitionReceipt: absent("never-existed"),
    notes:
      "Do not silently promote or rename this seed into Skills Foundry. The external repository is authoritative for reusable procedure; Atlas still needs a human lineage decision before this seed can change standing.",
  },
  {
    id: "seed.north-star",
    name: "North Star",
    aliases: ["north-star"],
    sourceRecords: [
      ev(
        "e.seed.north-star.incubation-directive",
        "mem/changes/POST-PR5-GOOGLE-CLOUD-SEED-INCUBATION-2026-08-18.md",
        "Named for recovery during the bounded Google Cloud incubation sprint; native definition explicitly unresolved.",
        "declared",
      ),
    ],
    standing: "unresolved_but_guarded",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent(
      "status-unknown",
      "No native North Star definition or authoritative implementation was recovered from repository evidence in this reconciliation pass.",
    ),
    alignment: "unknown",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes:
      "Definition unresolved. Preserve the name and fail closed rather than reconstructing a remembered meaning as canon.",
  },
  {
    id: "seed.saint-nick-protocol",
    name: "Saint Nick Protocol",
    aliases: ["saint-nick-protocol", "saint-nick"],
    sourceRecords: [
      ev(
        "e.seed.saint-nick.incubation-directive",
        "mem/changes/POST-PR5-GOOGLE-CLOUD-SEED-INCUBATION-2026-08-18.md",
        "Named as held/deferred and requiring recovery before implementation.",
        "declared",
      ),
      ev(
        "e.seed.saint-nick.doctrine",
        "src/modules/saint-nick/DOCTRINE.md",
        "Observed candidate Policy-layer doctrine; explicitly not ratified.",
      ),
      ev(
        "e.seed.saint-nick.module",
        "src/modules/saint-nick/index.ts",
        "Observed pure-function distribution planning implementation with no storage, events or autonomous delivery.",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "inspection_only",
    observedImplementation: declared("src/modules/saint-nick/", {
      source: "src/modules/saint-nick/index.ts",
      confidence: "observed",
      at: "2026-09-15",
    }),
    alignment: "divergent",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent(
      "not-yet-declared",
      "No human transition receipt promoting Saint Nick from deferred/candidate standing was found.",
    ),
    notes:
      "The module exists, but its own doctrine remains candidate and the earlier incubation record says held/deferred. Keep it guarded and surface the contradiction for human reconciliation rather than treating implementation as ratification.",
  },
  {
    id: "seed.mythic-registry",
    name: "Mythic Registry",
    aliases: ["mythic-registry"],
    sourceRecords: [
      ev(
        "e.seed.mythic-registry.incubation-directive",
        "mem/changes/POST-PR5-GOOGLE-CLOUD-SEED-INCUBATION-2026-08-18.md",
        "Named for recovery; native definition and present standing were explicitly unresolved.",
        "declared",
      ),
      ev(
        "e.seed.mythic-registry.expected-shape",
        "src/modules/companions/integration.ts",
        "Observed integration boundary declaring the shape Atlas expects from a Mythic registry.",
      ),
      ev(
        "e.seed.mythic-registry.holons-seed",
        "docs/seed/atlas-holons-occupational-identity-registry-seed-v0.1-2026-08-29.md",
        "Observed occupational identity registry seed related to the eventual Holons/Companions source.",
      ),
    ],
    standing: "unresolved_but_guarded",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent(
      "not-yet-declared",
      "Atlas has an expected integration shape and historical registry seed, but no authoritative Mythic Registry implementation was identified.",
    ),
    alignment: "unknown",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes:
      "The seam is not the source. Keep the production Holons/Companions boundary fail-closed until the authoritative registry identity and provenance are resolved.",
  },
  {
    id: "seed.live-account-provenance-receiver",
    name: "Live account provenance — bounded receiver",
    aliases: ["live-account-provenance-receiver", "chat-turn-provenance-receiver"],
    sourceRecords: [
      ev(
        "e.seed.provenance-receiver.record",
        "docs/integration/live-account-provenance-hand-2026-09-18.md",
        "Implementation record for exact-turn custody, authenticated intake and an explicit missing source bridge.",
        "declared",
      ),
      ev(
        "e.seed.provenance-receiver.contract",
        "src/modules/provenance-intake/chat-turn.ts",
        "Observed pure AtlasChatTurnCapture/v0 contract.",
      ),
      ev(
        "e.seed.provenance-receiver.route",
        "src/routes/api/public/hooks/chatgpt-provenance.ts",
        "Observed authenticated server-to-server receiver route.",
      ),
      ev(
        "e.seed.provenance-receiver.transition",
        "src/modules/holonarchy/seeds/transitions.ts#TRANS-PROVENANCE-RECEIVER-ESTABLISH-2026-09-19",
        "Explicit reconciliation establishes only the already-observed bounded receiver.",
        "declared",
      ),
    ],
    standing: "established",
    runtimeCeiling: "bounded_implementation",
    observedImplementation: declared("src/modules/provenance-intake/chat-turn.server.ts", {
      source: "src/modules/provenance-intake/chat-turn.server.ts",
      confidence: "observed",
      at: "2026-09-18",
    }),
    alignment: "aligned_implemented",
    predecessor: absent(
      "not-yet-declared",
      "This is a separately reconciled custody receiver, not a promotion or implementation of Conversation-as-Graph.",
    ),
    successor: declared("seed.live-account-provenance-source-bridge", {
      source: "docs/integration/live-account-provenance-hand-2026-09-18.md#critical-operational-absence",
      confidence: "declared",
      at: "2026-09-18",
    }),
    transitionReceipt: declared("TRANS-PROVENANCE-RECEIVER-ESTABLISH-2026-09-19", {
      source: "src/modules/holonarchy/seeds/transitions.ts",
      confidence: "declared",
      at: "2026-09-19",
    }),
    notes:
      "Owns exact-turn custody and an idempotent event receipt only. The Cloud Storage raw-object write and system-event emission are bounded existing adapters. It owns no conversation meaning, semantic graph, account state, deployment, provider authority, spending authority or automatic source capture.",
  },
  {
    id: "seed.live-account-provenance-source-bridge",
    name: "Live account provenance — source bridge",
    aliases: ["live-account-provenance-source-bridge", "chatgpt-provenance-source-bridge"],
    sourceRecords: [
      ev(
        "e.seed.provenance-bridge.absence",
        "docs/integration/live-account-provenance-hand-2026-09-18.md#critical-operational-absence",
        "The repository records account-wide automatic delivery as unobserved and not connected.",
        "declared",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent(
      "not-yet-declared",
      "No evidenced ChatGPT-account source hook delivers completed turns to Atlas at this head.",
    ),
    alignment: "aligned_deferred",
    predecessor: declared("seed.live-account-provenance-receiver", {
      source: "docs/integration/live-account-provenance-hand-2026-09-18.md#next-integration-event",
      confidence: "declared",
      at: "2026-09-18",
    }),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent(
      "never-existed",
      "No source-bridge connection or live-turn delivery transition has been authorised or evidenced.",
    ),
    notes:
      "Fail closed. An endpoint is not a source bridge. Connection, retries, backlog heartbeat, credentials, deployment and first-live-turn receipt each remain outside the established receiver identity until separately authorised and evidenced.",
  },
  {
    id: "seed.conversation-as-graph",
    name: "Conversation-as-Graph",
    aliases: ["conversation-as-graph"],
    sourceRecords: [
      ev(
        "e.seed.conversation-graph.incubation",
        "mem/doctrine/conversation-as-graph-incubation.md",
        "Stage Two incubation candidate; explicitly not doctrine.",
        "declared",
      ),
      ev(
        "e.seed.conversation-graph.baseline",
        "mem/changes/BASELINE-2026-08-17.md",
        "Baseline preserves Conversation-as-Graph as incubating and keeps related Subscription/Interest questions open.",
        "declared",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "no_runtime",
    observedImplementation: absent(
      "not-yet-declared",
      "References exist as doctrine and retrieval heuristics, but no canonical runtime primitive is authorised.",
    ),
    alignment: "aligned_deferred",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: absent("never-existed"),
    notes:
      "Existing cohesion validation explicitly refuses accidental promotion. Research may challenge the candidate; it may not turn heuristic reuse into ratification.",
  },
  {
    id: "seed.google-cloud-incubation",
    name: "Google Cloud — bounded seed incubation",
    aliases: ["google-cloud-incubation", "cloud-seed-incubation"],
    sourceRecords: [
      ev(
        "e.seed.gcp-incubation.directive",
        "mem/changes/POST-PR5-GOOGLE-CLOUD-SEED-INCUBATION-2026-08-18.md",
        "Accepted post-baseline Google Cloud incubation direction with execution and spend explicitly gated.",
        "declared",
      ),
      ev(
        "e.seed.gcp-incubation.transition",
        "src/modules/holonarchy/seeds/transitions.ts#TRANS-GCP-INCUBATION-2026-08-18",
        "Explicit incubation-authorisation transition preserves execution and spending gates.",
        "declared",
      ),
    ],
    standing: "deferred",
    runtimeCeiling: "no_runtime",
    observedImplementation: declared("src/modules/cloud/", {
      source: "src/modules/cloud/",
      confidence: "observed",
      at: "2026-09-15",
    }),
    alignment: "divergent",
    predecessor: absent("not-yet-declared"),
    successor: absent("not-yet-declared"),
    transitionReceipt: declared("TRANS-GCP-INCUBATION-2026-08-18", {
      source: "src/modules/holonarchy/seeds/transitions.ts",
      confidence: "declared",
      at: "2026-08-18",
    }),
    notes:
      "The incubation direction is accepted, but execution remains fail-closed. Existing Cloud implementation does not erase the retained gates: verify the credit envelope, satisfy execution prerequisites, enforce quotas/cutoffs, and obtain explicit approval before any cash spend beyond verified promotional credit.",
  },
  {
    id: "seed.council-v0",
    name: "Council/v0 — multi-seat advisory table",
    aliases: ["council-v0"],
    sourceRecords: [
      ev(
        "e.seed.council.authorisation",
        "docs/integration/council-v0-implementation-receipt-2026-09-14.md",
        "Human authorisation for a bounded advisory council, recorded with its live/declared/unavailable standing.",
        "declared",
      ),
      ev(
        "e.seed.council.establishment-transition",
        "src/modules/holonarchy/seeds/transitions.ts#TRANS-COUNCIL-ESTABLISH-2026-09-14",
        "Explicit establishment transition records the bounded implementation without implying wider authority.",
        "declared",
      ),
      ev(
        "e.seed.council.capability-authorisation-transition",
        "src/modules/holonarchy/seeds/transitions.ts#TRANS-COUNCIL-CAPAUTH-2026-09-14",
        "Explicit capability-authorisation transition narrows what Council may actually do.",
        "declared",
      ),
      ev(
        "e.seed.council.module",
        "src/modules/council/index.ts",
        "Council/v0 module: seats, transcript, bounded fan-out, one evidenced transport.",
      ),
      ev(
        "e.seed.council.route",
        "src/routes/_app.more.council.tsx",
        "A live route renders the council table.",
      ),
      ev(
        "e.seed.council.tests",
        "src/modules/council/__tests__/council.test.ts",
        "Tests cover seat refusal, authority, partial results and transcript provenance.",
      ),
    ],
    standing: "established",
    runtimeCeiling: "bounded_implementation",
    observedImplementation: declared("src/modules/council", {
      source: "src/modules/council/index.ts",
      confidence: "observed",
      at: "2026-09-14",
    }),
    alignment: "aligned_implemented",
    predecessor: absent(
      "not-yet-declared",
      "Council/v0 descends from no deferred seed. It is a separately authorised implementation.",
    ),
    successor: absent("not-yet-declared"),
    transitionReceipt: declared("PROM-COUNCIL-2026-09-14", {
      source: "src/modules/holonarchy/seeds/promotions.ts",
      confidence: "observed",
      at: "2026-09-14",
    }),
    notes:
      "NON-EQUIVALENCE: Council/v0 is not seed.ethical-review-panel and not seed.mythic-senate. Both keep their standing unchanged and are neither activated nor reinterpreted by this record. Council/v0 is an advisory table of provider-independent seats; exactly one seat has an evidenced transport, the rest are declared or unavailable. Membership grants no authority over Atlas, the repository, deployment, security actions or data. Establishment and capability authorisation are now separately represented transitions.",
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

/**
 * Deferral evidence quality — derived, never asserted.
 *
 * A seed may not be cited as deferred *because the guard guards it*, while the
 * guard is itself derived from the seed's standing. That loop is not evidence.
 * `GUARD_SOURCE` may therefore never appear in a seed's sourceRecords, and a
 * deferred seed with no independent record reads `unresolved_but_guarded`:
 * still guarded, honestly unevidenced.
 */
export const GUARD_SOURCE = "src/modules/holonarchy/rehearsal/hard-stops.ts";

export type DeferralEvidence = "independent" | "unresolved_but_guarded" | "not_applicable";

export function deferralEvidence(seed: SeedRecord): DeferralEvidence {
  if (seed.standing === "unresolved_but_guarded") return "unresolved_but_guarded";
  if (seed.standing !== "deferred") return "not_applicable";
  const independent = seed.sourceRecords.filter((r) => !r.source.startsWith(GUARD_SOURCE));
  return independent.length > 0 ? "independent" : "unresolved_but_guarded";
}

/** Seeds whose deferral currently rests on no independent record. */
export function unevidencedDeferrals(): SeedRecord[] {
  return SEED_REGISTER.filter((s) => deferralEvidence(s) === "unresolved_but_guarded");
}

/** Any seed that cites the derived guard as its own evidence. Must stay empty. */
export function circularEvidenceSeeds(): SeedRecord[] {
  return SEED_REGISTER.filter((s) => s.sourceRecords.some((r) => r.source.startsWith(GUARD_SOURCE)));
}
