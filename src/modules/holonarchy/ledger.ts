// Reconciliation ledger — durable receipts for architectural claims.
//
// A claim is not a decision. Every entry states what happens if it is wrong,
// and what would have to be true to resolve it. `implementationAuthority`
// is `inspection_only` throughout v0.1.

import { ev } from "./subjects";
import { absent, type ReconciliationClaim } from "./types";

const TS = "2026-08-30T00:00:00.000Z";

function claim(c: Omit<ReconciliationClaim, "timestamp" | "steward" | "implementationAuthority"> & Partial<ReconciliationClaim>): ReconciliationClaim {
  return {
    timestamp: TS,
    steward: absent("not-yet-declared", "No steward assigned to this claim yet."),
    implementationAuthority: "inspection_only",
    ...c,
  } as ReconciliationClaim;
}

export const LEDGER: ReconciliationClaim[] = [
  claim({
    id: "RC-HUB-001",
    statement:
      "Hub is currently treated as the universal ontological ancestor of bounded identity. The evidence supports Hub as one embodiment, not as the ancestor.",
    subjects: ["hub-core", "atlas", "htc"],
    claimedLayer: "implementation",
    standing: "provisional",
    evidenceFor: [
      ev("e.hubcore", "src/atlas/core.ts", "'Every Hub owns exactly one Core' — identity expressed only Hub-side."),
      ev("e.rc.hub.mounts", "src/modules/consoles/types.ts", "Modules mount into Consoles; Consoles project Domains — no Hub required for identity."),
    ],
    evidenceAgainst: [
      ev("e.rc.hub.against", "src/witness/core/identity.ts", "Witness holds identity with no Hub anywhere in its dependency graph.", "observed"),
      ev("e.cz.sdk", "src/cropzero/sdk.ts", "CropZero has bounded identity and no Hub.", "observed"),
    ],
    contradictions: ["cq.hub-universal"],
    priorClaims: [],
    supersedes: [],
    mustNotBeSupersededBy: ["Any claim that infers Hub parentage from folder position or route prefix."],
    consequenceIfWrong:
      "If Hub really is constitutional, demoting it would scatter identity ownership. If it is not and we keep it, every new bounded identity is forced into a Hub shape it does not need.",
    resolutionConditions: [
      "A written statement of what bounded identity requires, independent of Hub.",
      "At least two non-Hub identities passing that statement (Witness and CropZero are candidates).",
    ],
    notes: "Do not refactor production code on the strength of this claim.",
  }),
  claim({
    id: "RC-HTC-002",
    statement:
      "HTC owns its own domain truth even though its runtime is physically fused inside the Atlas repository.",
    subjects: ["htc", "atlas"],
    claimedLayer: "projection",
    standing: "accepted",
    evidenceFor: [
      ev("e.htc.fused", "src/modules/software/federation.ts", "Declared embodiment state fused_pending_extraction with htc as truth owner."),
      ev("e.cap.pricing", "src/shared/config/pricing.ts", "Pricing is HTC's single source of truth, not Atlas's."),
    ],
    evidenceAgainst: [
      ev("e.htc.code", "src/modules/jobs", "Physical containment could be read as Atlas ownership.", "inferred"),
    ],
    contradictions: ["cq.htc-fusion"],
    priorClaims: [],
    supersedes: [],
    mustNotBeSupersededBy: ["Any claim deriving truth ownership from repository containment."],
    consequenceIfWrong:
      "Atlas would silently become the product layer it explicitly excludes, and extraction would later require untangling ownership as well as code.",
    resolutionConditions: ["Extraction authorised, or a written boundary contract for HTC equivalent to homeflow-boundary/v1."],
    notes: "Fusion is an evolutionary state, not permission to add product features to Atlas.",
  }),
  claim({
    id: "RC-ALICE-003",
    statement: "'Alice' has no architectural standing in this repository beyond the product name 'Alice's Chess Companion'.",
    subjects: ["alice", "alice-chess"],
    claimedLayer: "unresolved",
    standing: "provisional",
    evidenceFor: [
      ev("e.alice.name", "src/modules/software/federation.ts", "Only alice-chess is declared.", "observed"),
    ],
    evidenceAgainst: [],
    contradictions: ["cq.perspective-flattened", "cq.lineage-identity"],
    priorClaims: [],
    supersedes: [],
    mustNotBeSupersededBy: ["Any claim that reads the shared token 'Alice' as shared identity."],
    consequenceIfWrong:
      "If Alice is a genuine institutional-scale perspective, recording it as absent loses a layer of the model; if it is not, asserting it invents an authority with no evidence.",
    resolutionConditions: ["A doctrine file declaring Alice's layer, boundary and truth ownership."],
    notes: "Recorded so the question survives the conversation that raised it.",
  }),
  claim({
    id: "RC-PRIM-004",
    statement: "Atlas currently carries three overlapping primitive vocabularies (8-primitive core, 5-primitive ontology, 5-layer spine).",
    subjects: ["primitive-set", "atlas"],
    claimedLayer: "policy",
    standing: "contradicted",
    evidenceFor: [
      ev("e.prim.core", "src/atlas/core.ts", "event, registry, capability, provenance, relationship, time, place, intent."),
      ev("e.prim.ontology", "src/modules/software/identity-ontology.ts", "Identity, Provenance, Relationship, Event, Evidence."),
      ev("e.prim.spine", "src/modules/ARCHITECTURE.md", "Identity, Events, Relationships, Evidence, Stewardship.", "declared"),
    ],
    evidenceAgainst: [],
    contradictions: ["cq.primitive-set"],
    priorClaims: [],
    supersedes: [],
    mustNotBeSupersededBy: ["Any silent renaming pass that hides the divergence instead of reconciling it."],
    consequenceIfWrong:
      "If these are generational renamings rather than a contradiction, forcing convergence would erase provenance of how the model matured.",
    resolutionConditions: ["A mapping table showing, for each of the three sets, which term corresponds to which and which are genuinely absent."],
    notes: "Apply the regeneration test before deleting any primitive.",
  }),
  claim({
    id: "RC-CAP-005",
    statement: "A capability may exist in the repository with no identifiable steward; CropZero's image-transform capability is the current instance.",
    subjects: ["cropzero"],
    claimedLayer: "implementation",
    standing: "accepted",
    evidenceFor: [
      ev("e.cz.protocol", "src/cropzero/protocol", "Complete versioned protocol and conformance suite."),
      ev("e.rc.cap.nofed", "src/modules/software/federation.ts", "No federation entry for CropZero.", "observed"),
    ],
    evidenceAgainst: [],
    contradictions: ["cq.capability-unstewarded"],
    priorClaims: [],
    supersedes: [],
    mustNotBeSupersededBy: ["Any claim that infers Atlas stewardship from repository containment."],
    consequenceIfWrong: "A capability without a steward has no one accountable for its behaviour, its licence or its retirement.",
    resolutionConditions: ["A declared steward, or a federation entry classifying CropZero explicitly."],
    notes: "Typed as unstewarded rather than assigned to Atlas by default.",
  }),
  claim({
    id: "RC-ABS-006",
    statement: "Two absence vocabularies coexist: Witness's eight typed absences and the Software Hub's six AbsenceKind values.",
    subjects: ["witness", "software-hub"],
    claimedLayer: "policy",
    standing: "provisional",
    evidenceFor: [
      ev("e.witness.absence", "src/witness/protocol/absence.ts", "Witness ABSENCE_TYPES."),
      ev("e.rc.abs.software", "src/modules/software/types.ts", "AbsenceKind: never-existed, cannot-locate, not-yet-declared, superseded, provenance-lost, status-unknown."),
    ],
    evidenceAgainst: [
      ev("e.rc.abs.scope", "src/witness/protocol/absence.ts", "Witness is deliberately portable and must not depend on Atlas modules.", "observed"),
    ],
    contradictions: ["cq.absence-vocabularies"],
    priorClaims: [],
    supersedes: [],
    mustNotBeSupersededBy: ["Any merge that makes Witness depend on Atlas types."],
    consequenceIfWrong: "Forcing one vocabulary would break Witness portability; leaving both risks divergent meanings for the same word.",
    resolutionConditions: ["A published equivalence mapping between the two sets, owned by neither module exclusively."],
    notes: "This module reuses the Software Hub vocabulary and does not invent a third.",
  }),
  claim({
    id: "RC-CONN-007",
    statement: "No connection in the observed graph grants authority; every authority-bearing edge must name an explicit authority reference.",
    subjects: ["atlas", "homeflow", "alice-chess", "founders-compass"],
    claimedLayer: "policy",
    standing: "accepted",
    evidenceFor: [
      ev("e.rc.conn.gw", "src/modules/gateway/lib/capability.ts", "Deny by default; no implicit widening of verbs."),
      ev("e.rc.conn.fed", "src/contracts/product-federation/v0/index.ts", "A connection is a channel, not an authority grant."),
    ],
    evidenceAgainst: [],
    contradictions: [],
    priorClaims: [],
    supersedes: [],
    mustNotBeSupersededBy: ["Any convenience change that lets a federation edge imply a permission."],
    consequenceIfWrong: "Silent privilege escalation across product boundaries.",
    resolutionConditions: ["Already accepted; re-open only on counter-evidence."],
    notes: "Enforced structurally by the relationship invariant check.",
  }),
  claim({
    id: "RC-DIAMOND-002",
    timestamp: "2026-09-10T00:00:00.000Z",
    statement:
      "Diamond's runtime expansion can be described, measured for readiness and given its own receipt without being built. Its capabilities remain deferred under seed.diamond-runtime-expansion at runtime ceiling no_runtime.",
    subjects: ["diamond-runtime-expansion", "atlas"],
    claimedLayer: "policy",
    standing: "accepted",
    evidenceFor: [
      ev(
        "e.rc.diamond2.seed",
        "src/modules/holonarchy/seeds/register.ts#seed.diamond-runtime-expansion",
        "Standing deferred, runtime ceiling no_runtime, no transition receipt.",
        "observed",
      ),
      ev(
        "e.rc.diamond2.guard",
        "src/modules/holonarchy/rehearsal/hard-stops.ts",
        "The derived guard withholds any migration activating this seed with DEFERRED_SEED_WOULD_ACTIVATE.",
        "observed",
      ),
      ev(
        "e.rc.diamond2.receipt",
        "src/modules/diamond/lib/expansion-receipt.ts",
        "RC-DIAMOND-002 derives inherited foundations and unsatisfied gates from the bounded implementation.",
        "observed",
      ),
      ev(
        "e.rc.diamond2.surface",
        "src/routes/_app.more.diamond.expansion.tsx",
        "Read-only readiness surface at /more/diamond/expansion.",
        "observed",
      ),
    ],
    evidenceAgainst: [
      ev(
        "e.rc.diamond2.against",
        "src/modules/diamond/",
        "A detailed readiness record could be misread as a build plan already sanctioned.",
        "inferred",
      ),
    ],
    contradictions: [],
    priorClaims: ["RC-DIAMOND-001"],
    supersedes: [],
    mustNotBeSupersededBy: [
      "Any claim that reads gate satisfaction as authorisation.",
      "Any claim that promotes one expansion capability by promoting the seed as a whole.",
    ],
    consequenceIfWrong:
      "If readiness is mistaken for permission, Diamond gains credentials, third-party reach or unattended execution with no custody, attestation or attribution model behind it.",
    resolutionConditions: [
      "A human-authored promotion receipt in src/modules/holonarchy/seeds/promotions.ts naming a specific capability.",
      "Every gate for that capability satisfied by repository evidence, with a recorded rollback path.",
    ],
    notes:
      "Successor record to RC-DIAMOND-001. Readiness is distance, never permission. Runtime expansion may ultimately belong to the declared Diamond Security Suite embodiment rather than Atlas.",
  }),
];

export function claimById(id: string): ReconciliationClaim | undefined {
  return LEDGER.find((c) => c.id === id);
}

/** v0.1 invariant: nothing in the ledger authorises implementation. */
export function claimsGrantingImplementation(): ReconciliationClaim[] {
  return LEDGER.filter((c) => c.implementationAuthority !== "inspection_only");
}
