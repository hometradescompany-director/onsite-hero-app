// RC-DIAMOND-002 — runtime expansion readiness receipt.
//
// The successor seed `seed.diamond-runtime-expansion` is PRESENTLY DEFERRED with
// runtime ceiling `no_runtime`, and the derived hard-stop guard withholds any
// migration that would activate it. This receipt therefore builds the ONLY thing
// that can be built from the bounded implementation without a human promotion:
// the derived readiness record for that expansion.
//
// It states, per capability, what the expansion would add, what the bounded
// implementation already contributes toward it, and exactly which gates remain
// unsatisfied. Nothing here implements, schedules, enables or authorises a
// single expansion capability. Readiness is not permission.

import { MAX_PERMITTED_TIER, TIER_ORDER } from "../types";
import { DIAMOND_ACTION_MATRIX } from "./roles";
import { seedById } from "@/modules/holonarchy/seeds/register";
import { promotionsForSeed, SEED_PROMOTION_RECEIPTS } from "@/modules/holonarchy/seeds/promotions";
import { DEFERRED_SEEDS } from "@/modules/holonarchy/rehearsal/hard-stops";

export const DIAMOND_EXPANSION_CLAIM_ID = "RC-DIAMOND-002" as const;
export const DIAMOND_EXPANSION_RECEIPT_ID = "RES-RC-DIAMOND-002-2026-09-10" as const;
export const DIAMOND_EXPANSION_RECEIPT_AT = "2026-09-10T00:00:00.000Z" as const;
export const DIAMOND_EXPANSION_SEED_ID = "seed.diamond-runtime-expansion" as const;

export const DIAMOND_EXPANSION_LABEL =
  "READINESS ONLY — RUNTIME EXPANSION REMAINS DEFERRED AND GUARDED, NOTHING IS AUTHORISED OR BUILT" as const;

/** A gate that must be satisfied before the capability could even be proposed. */
export interface ExpansionGate {
  id: string;
  requirement: string;
  /** `satisfied` only when repository evidence demonstrates it today. */
  state: "satisfied" | "unsatisfied";
  evidence: string;
}

export type ExpansionCapabilityState = "deferred" | "refused_categorically";

export interface DiamondExpansionCapabilityRow {
  id: string;
  area: "authorisation" | "consequence_ceiling" | "observation" | "governance";
  statement: string;
  state: ExpansionCapabilityState;
  /** What the bounded implementation already contributes toward this capability. */
  inheritedFoundation: string[];
  gates: ExpansionGate[];
  /** What goes wrong if this is built before its gates are satisfied. */
  consequenceIfBuiltEarly: string;
}

export interface DiamondExpansionReceipt {
  receiptId: typeof DIAMOND_EXPANSION_RECEIPT_ID;
  claimId: typeof DIAMOND_EXPANSION_CLAIM_ID;
  seedId: typeof DIAMOND_EXPANSION_SEED_ID;
  predecessorSeedId: "seed.diamond-bounded-interface";
  seedStanding: string;
  runtimeCeiling: string;
  /** True while the derived hard-stop guard withholds activation of this seed. */
  guarded: boolean;
  guardCode: "DEFERRED_SEED_WOULD_ACTIVATE";
  capabilities: DiamondExpansionCapabilityRow[];
  /** Human decisions observed for this seed. Empty means nothing is authorised. */
  authorisingReceipts: { id: string; decidedAt: string; decisionActor: string; scope: string }[];
  /** Exactly what a human would have to author for this seed to be promoted. */
  promotionRequirements: string[];
  authorityBefore: "no_runtime";
  authorityAfter: "no_runtime";
  outcome: "readiness_recorded_expansion_withheld" | "authorisation_observed";
  unresolvedQuestions: string[];
  createdAt: string;
  label: typeof DIAMOND_EXPANSION_LABEL;
}

function tiersAboveCeiling(): string[] {
  return TIER_ORDER.slice(TIER_ORDER.indexOf(MAX_PERMITTED_TIER) + 1).map(String);
}

function unsatisfied(id: string, requirement: string, evidence: string): ExpansionGate {
  return { id, requirement, state: "unsatisfied", evidence };
}

function satisfied(id: string, requirement: string, evidence: string): ExpansionGate {
  return { id, requirement, state: "satisfied", evidence };
}

function expansionRows(): DiamondExpansionCapabilityRow[] {
  return [
    {
      id: "exp.authenticated-testing",
      area: "authorisation",
      statement: "Probing with operator-supplied credentials against an attested target.",
      state: "deferred",
      inheritedFoundation: [
        "src/modules/diamond/lib/guardian.ts — attestation is already checked before any probe.",
        "src/modules/diamond/lib/envelope.ts — request and concurrency envelope already bounds a run.",
        `src/modules/diamond/lib/roles.ts — ${DIAMOND_ACTION_MATRIX.length} actions already gated by explicit role policy.`,
      ],
      gates: [
        satisfied(
          "gate.attestation",
          "Ownership attestation must precede any request.",
          "src/modules/diamond/lib/guardian.ts",
        ),
        unsatisfied(
          "gate.credential-custody",
          "A declared custody model for stored credentials: where they live, who can read them, how they expire and how their use is attributed.",
          "No credential store, secret binding or custody doctrine exists under src/modules/diamond/.",
        ),
        unsatisfied(
          "gate.blast-radius",
          "A written statement of what an authenticated session can reach that an anonymous one cannot, and why that stays inside the consequence ceiling.",
          "src/modules/diamond/DOCTRINE.md declares the passive-observation ceiling only.",
        ),
        unsatisfied(
          "gate.promotion",
          "A human-authored promotion receipt for seed.diamond-runtime-expansion.",
          "src/modules/holonarchy/seeds/promotions.ts records no receipt for this seed.",
        ),
      ],
      consequenceIfBuiltEarly:
        "Diamond would hold live credentials with no custody, expiry or attribution model — the exact class of capability its own doctrine categorically refuses.",
    },
    {
      id: "exp.third-party-targets",
      area: "authorisation",
      statement: "Assessing systems Atlas does not own.",
      state: "refused_categorically",
      inheritedFoundation: [
        "src/modules/diamond/lib/scope.ts — scope discipline and over-broad refusal already exist.",
      ],
      gates: [
        unsatisfied(
          "gate.external-attestation",
          "An external attestation authority: who signs, what it binds, how it is revoked and how a forged authorisation is detected.",
          "Only self-owned attestation is evidenced; no third-party authorisation path is declared anywhere.",
        ),
        unsatisfied(
          "gate.legal-basis",
          "A recorded legal basis per target jurisdiction, held as evidence rather than assertion.",
          "No legal-basis record exists in this repository.",
        ),
        unsatisfied(
          "gate.promotion",
          "A human-authored promotion receipt for seed.diamond-runtime-expansion.",
          "src/modules/holonarchy/seeds/promotions.ts records no receipt for this seed.",
        ),
      ],
      consequenceIfBuiltEarly:
        "Unauthorised testing of a third party is not a configuration mistake; it is the failure mode the entire bounded scope exists to prevent.",
    },
    {
      id: "exp.tiers-above-ceiling",
      area: "consequence_ceiling",
      statement: `Probe tiers above ${MAX_PERMITTED_TIER}: ${tiersAboveCeiling().join(", ") || "none declared"}.`,
      state: "refused_categorically",
      inheritedFoundation: [
        "src/modules/diamond/types.ts — the ladder is already enumerated and ordered.",
        "src/modules/diamond/lib/approvals.ts — per-tier approval already exists below the ceiling.",
      ],
      gates: [
        satisfied(
          "gate.ladder-declared",
          "The consequence ladder must be explicit before any rung can be discussed.",
          "src/modules/diamond/types.ts#TIER_ORDER",
        ),
        unsatisfied(
          "gate.reversibility",
          "A demonstrated reversal path for each tier above the ceiling, tested before the tier is reachable.",
          "No reversal or restoration harness exists for tiers above the ceiling.",
        ),
        unsatisfied(
          "gate.constitutional-decision",
          "Raising MAX_PERMITTED_TIER is a constitutional decision, not a setting, and requires its own receipt.",
          "src/modules/diamond/DOCTRINE.md",
        ),
      ],
      consequenceIfBuiltEarly:
        "The ceiling is the reason the bounded implementation was permitted at all. Raising it silently would invalidate RC-DIAMOND-001.",
    },
    {
      id: "exp.autonomous-scheduling",
      area: "governance",
      statement: "Recurring unattended assessments with no human initiating each run.",
      state: "deferred",
      inheritedFoundation: [
        "src/modules/diamond/lib/diamond.functions.ts — every run already records its initiating operator.",
        "src/modules/diamond/lib/notifications.ts — declared channels can already carry transitions to a human.",
        "src/modules/diamond/lib/envelope.ts#abortRun — abort can never be blocked by a gate.",
      ],
      gates: [
        satisfied(
          "gate.unblockable-abort",
          "Abort and emergency stop must be impossible to gate.",
          "src/modules/diamond/lib/envelope.ts#abortRun",
        ),
        unsatisfied(
          "gate.attribution-without-operator",
          "An attribution model for a run no human initiated: who is accountable, and how consent is evidenced at execution time rather than at configuration time.",
          "Provenance currently derives accountability from the initiating operator.",
        ),
        unsatisfied(
          "gate.drift-detection",
          "Detection for a schedule still running against a target whose attestation has lapsed or whose scope has changed.",
          "Attestation expiry is checked per run, not per schedule; no schedule exists to check.",
        ),
        unsatisfied(
          "gate.promotion",
          "A human-authored promotion receipt for seed.diamond-runtime-expansion.",
          "src/modules/holonarchy/seeds/promotions.ts records no receipt for this seed.",
        ),
      ],
      consequenceIfBuiltEarly:
        "An unattended agent acting on a lapsed authorisation would produce actions no one authorised and no one is accountable for.",
    },
  ];
}

export function buildDiamondExpansionReceipt(
  at: string = DIAMOND_EXPANSION_RECEIPT_AT,
): DiamondExpansionReceipt {
  const seed = seedById(DIAMOND_EXPANSION_SEED_ID);
  // A receipt re-attributed by a later corrective receipt is history, not
  // present authorisation. PROM-DIAMOND-2026-09-08 was re-attributed to the
  // bounded interface by PROM-DIAMOND-IFACE-2026-09-09; it stands unedited.
  const corrected = new Set(
    SEED_PROMOTION_RECEIPTS.map((r) => r.corrects).filter((id): id is string => Boolean(id)),
  );
  const authorising = promotionsForSeed(DIAMOND_EXPANSION_SEED_ID)
    .slice()
    .sort((a, b) => a.decidedAt.localeCompare(b.decidedAt))
    .filter((r) => !corrected.has(r.id))
    .map((r) => ({ id: r.id, decidedAt: r.decidedAt, decisionActor: r.decisionActor, scope: r.scope }));

  return {
    receiptId: DIAMOND_EXPANSION_RECEIPT_ID,
    claimId: DIAMOND_EXPANSION_CLAIM_ID,
    seedId: DIAMOND_EXPANSION_SEED_ID,
    predecessorSeedId: "seed.diamond-bounded-interface",
    seedStanding: seed?.standing ?? "unknown",
    runtimeCeiling: seed?.runtimeCeiling ?? "unknown",
    guarded: DEFERRED_SEEDS.has("diamond-runtime-expansion"),
    guardCode: "DEFERRED_SEED_WOULD_ACTIVATE",
    capabilities: expansionRows(),
    authorisingReceipts: authorising,
    promotionRequirements: [
      "A human decision actor named in a new append-only receipt in src/modules/holonarchy/seeds/promotions.ts.",
      "An explicit scope naming which of the four capabilities is promoted — promotion of one is never promotion of all.",
      "A runtime ceiling above no_runtime, stated in the seed record rather than implied by code.",
      "Every gate for the promoted capability satisfied with repository evidence, not intent.",
      "A rollback path recorded before the first run, not after it.",
    ],
    authorityBefore: "no_runtime",
    authorityAfter: "no_runtime",
    outcome: authorising.length > 0 ? "authorisation_observed" : "readiness_recorded_expansion_withheld",
    unresolvedQuestions: [
      "Does runtime expansion belong in Atlas at all, or in the declared Diamond Security Suite embodiment?",
      "Can authenticated testing exist without Diamond becoming a credential holder?",
      "What evidence would establish an external attestation authority Atlas can verify rather than trust?",
    ],
    createdAt: at,
    label: DIAMOND_EXPANSION_LABEL,
  };
}

export interface DiamondExpansionReadiness {
  satisfied: number;
  total: number;
  percent: number;
  capabilitiesReady: number;
  capabilitiesTotal: number;
}

/**
 * Readiness over declared gates. This is a measure of DISTANCE, never of
 * permission: 100% readiness would still require a human promotion receipt.
 */
export function diamondExpansionReadiness(
  receipt: DiamondExpansionReceipt = buildDiamondExpansionReceipt(),
): DiamondExpansionReadiness {
  const gates = receipt.capabilities.flatMap((c) => c.gates);
  const satisfiedCount = gates.filter((g) => g.state === "satisfied").length;
  return {
    satisfied: satisfiedCount,
    total: gates.length,
    percent: gates.length === 0 ? 0 : Math.round((satisfiedCount / gates.length) * 100),
    capabilitiesReady: receipt.capabilities.filter((c) => c.gates.every((g) => g.state === "satisfied")).length,
    capabilitiesTotal: receipt.capabilities.length,
  };
}
