// Contradiction queue — ranked by consequence, not by ease of fixing.
//
// Ordering axes, most consequential first: constitutional, authority,
// truth duplication, continuity loss, commercial, implementation cost.

import { ev } from "./subjects";
import type { ContradictionEntry, ContradictionRanking } from "./types";

function rank(r: Partial<ContradictionRanking>): ContradictionRanking {
  return {
    constitutional: 0,
    authority: 0,
    truthDuplication: 0,
    continuityLoss: 0,
    commercial: 0,
    implementationCost: 0,
    ...r,
  };
}

export const CONTRADICTIONS: ContradictionEntry[] = [
  {
    id: "cq.hub-universal",
    kind: "HUB_ASSUMED_AS_UNIVERSAL_PARENT",
    subjects: ["hub-core", "atlas", "witness", "cropzero"],
    statement:
      "Hub is treated as the container of bounded identity, yet Witness and CropZero hold bounded identity with no Hub. Either Hub is one embodiment among several, or those two are constitutionally malformed.",
    detectedBy: "derived",
    evidence: [
      ev("e.hubcore", "src/atlas/core.ts", "'Every Hub owns exactly one Core'."),
      ev("e.cz.sdk", "src/cropzero/sdk.ts", "Bounded identity without a Hub."),
    ],
    ranking: rank({ constitutional: 3, authority: 2, continuityLoss: 2, implementationCost: 3 }),
    claimRefs: ["RC-HUB-001"],
    resolutionConditions: ["Define bounded identity independently of Hub, then re-test both non-Hub identities against it."],
  },
  {
    id: "cq.primitive-set",
    kind: "INCOMPATIBLE_PRIMITIVE_SET",
    subjects: ["primitive-set"],
    statement:
      "Three primitive vocabularies coexist (8 in core, 5 in identity ontology, 5 in the spine). 'Capability', 'place' and 'intent' appear in one and not the others; 'Stewardship' appears only in the spine.",
    detectedBy: "derived",
    evidence: [
      ev("e.prim.core", "src/atlas/core.ts", "Eight primitives."),
      ev("e.prim.spine", "src/modules/ARCHITECTURE.md", "Five spine layers.", "declared"),
    ],
    ranking: rank({ constitutional: 3, authority: 1, continuityLoss: 2, implementationCost: 2 }),
    claimRefs: ["RC-PRIM-004"],
    resolutionConditions: ["Publish a term-by-term mapping; apply the regeneration test before deleting any term."],
  },
  {
    id: "cq.htc-fusion",
    kind: "EMBODIMENT_CONFUSED_WITH_TRUTH_OWNER",
    subjects: ["htc", "atlas"],
    statement:
      "HTC's runtime lives inside the Atlas repository. Containment invites the reading that Atlas owns HTC's truth, which the federation registry explicitly denies.",
    detectedBy: "declared",
    evidence: [
      ev("e.htc.fused", "src/modules/software/federation.ts", "fused_pending_extraction; truth owner htc."),
      ev("e.htc.code", "src/modules/jobs", "Product-layer code physically inside Atlas."),
    ],
    ranking: rank({ constitutional: 2, authority: 2, truthDuplication: 2, continuityLoss: 1, commercial: 2, implementationCost: 3 }),
    claimRefs: ["RC-HTC-002"],
    resolutionConditions: ["An HTC boundary contract equivalent to homeflow-boundary/v1, or authorised extraction."],
  },
  {
    id: "cq.capability-unstewarded",
    kind: "CAPABILITY_WITHOUT_STEWARD",
    subjects: ["cropzero"],
    statement: "cap.image.transform has no declared steward and no federation entry. Its ownership is typed unknown rather than assigned by default.",
    detectedBy: "derived",
    evidence: [ev("e.cz.protocol", "src/cropzero/protocol", "Complete capability, no declared owner.")],
    ranking: rank({ constitutional: 1, authority: 2, commercial: 2, implementationCost: 1 }),
    claimRefs: ["RC-CAP-005"],
    resolutionConditions: ["Declare a steward or a federation classification for CropZero."],
  },
  {
    id: "cq.absence-vocabularies",
    kind: "DUPLICATED_ONTOLOGY_VOCABULARY",
    subjects: ["witness", "software-hub"],
    statement: "Two typed-absence vocabularies exist. Both are correct in scope; neither is mapped to the other.",
    detectedBy: "derived",
    evidence: [
      ev("e.witness.absence", "src/witness/protocol/absence.ts", "Eight typed absences."),
      ev("e.rc.abs.software", "src/modules/software/types.ts", "Six AbsenceKind values."),
    ],
    ranking: rank({ constitutional: 1, truthDuplication: 2, implementationCost: 1 }),
    claimRefs: ["RC-ABS-006"],
    resolutionConditions: ["Publish an equivalence mapping without making Witness depend on Atlas."],
  },
  {
    id: "cq.perspective-flattened",
    kind: "PERSPECTIVE_MODEL_FLATTENED",
    subjects: ["alice", "a1-a1"],
    statement:
      "Perspective-scale concepts (Alice, A1-A1) exist in doctrine and conversation but have no layer, boundary or truth owner in the observed graph.",
    detectedBy: "derived",
    evidence: [ev("e.a1a1.lock", "mem/doctrine/a1-a1-perspective-lock.md", "Recorded in doctrine only.", "declared")],
    ranking: rank({ constitutional: 2, continuityLoss: 2 }),
    claimRefs: ["RC-ALICE-003"],
    resolutionConditions: ["Assign each a layer under the four-layer discriminator, or record them as explicitly non-architectural."],
  },
  {
    id: "cq.lineage-identity",
    kind: "LINEAGE_CONFUSED_WITH_IDENTITY",
    subjects: ["holons-companions", "alice-chess", "alice", "mythic-companions"],
    statement:
      "Shared names carry lineage, not identity: Companions/Holons, Alice/Alice's Chess Companion, Mythic Companions/Holons. Each pair risks being read as one thing.",
    detectedBy: "declared",
    evidence: [ev("e.holons.index", "src/modules/holons/index.ts", "Naming succession explicitly recorded as an alias, not an identity.")],
    ranking: rank({ constitutional: 1, continuityLoss: 2 }),
    claimRefs: ["RC-ALICE-003"],
    resolutionConditions: ["Keep DERIVED_FROM edges distinct from identity edges in every projection."],
  },
  {
    id: "cq.projection-as-reality",
    kind: "PROJECTION_PRETENDING_TO_BE_REALITY",
    subjects: ["cosmos", "software-hub", "eyes"],
    statement:
      "Projections are the most visible surfaces in the repository. Visibility invites promotion to Reality; the four-layer doctrine forbids it.",
    detectedBy: "derived",
    evidence: [ev("e.cosmos.types", "src/modules/cosmos/types.ts", "Cosmos owns no data — geometry and legibility only.")],
    ranking: rank({ constitutional: 2, truthDuplication: 1 }),
    claimRefs: [],
    resolutionConditions: ["Every projection keeps a stated caveat naming what it is a view of."],
  },
  {
    id: "cq.intake-absence-typed",
    kind: "UNKNOWN_ERASED_INSTEAD_OF_TYPED",
    subjects: ["provenance-intake"],
    statement:
      "Custody intake is blocked by absent credentials. The risk is recording this as 'not built' rather than as an operational absence of a built capability.",
    detectedBy: "declared",
    evidence: [ev("e.intake", "src/modules/provenance-intake", "Posture blocked_by_custody.")],
    ranking: rank({ constitutional: 1, continuityLoss: 1, implementationCost: 1 }),
    claimRefs: [],
    resolutionConditions: ["Credentials provisioned, or the absence re-typed if the capability is retired."],
  },
];

export function contradictionWeight(r: ContradictionRanking): number {
  return r.constitutional * 100 + r.authority * 50 + r.truthDuplication * 25 + r.continuityLoss * 12 + r.commercial * 6 - r.implementationCost;
}

/** Ranked by consequence. Implementation cost only ever breaks ties downward. */
export function rankedContradictions(entries: readonly ContradictionEntry[] = CONTRADICTIONS): ContradictionEntry[] {
  return [...entries].sort((a, b) => contradictionWeight(b.ranking) - contradictionWeight(a.ranking));
}
