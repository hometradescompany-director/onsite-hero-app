// Append-only promotion receipts for deferred seeds.
//
// A receipt here records a HUMAN-AUTHORED authorisation that a seed's written
// record and its observed implementation may be reconciled. It is evidence of
// a decision, never a grant of runtime, commercial or migration authority, and
// never inferred from code presence, adjacency or naming.
//
// Receipts are append-only: never edit or delete an existing entry. A later
// decision is recorded as an additional receipt.

export type PromotionScope =
  | "rendered_interface_only"
  | "bounded_actionable_interface"
  | "identity_correction";

export interface SeedPromotionReceipt {
  /** Stable receipt id. Never reused. */
  id: string;
  /** Seed register id this receipt authorises. */
  seedId: string;
  /** ISO date the decision was authored. */
  decidedAt: string;
  /** Human accountable for the decision. Not Atlas, not any AI or runtime. */
  decisionActor: string;
  /** Institutional continuity holder. */
  continuingSteward: string;
  /** Where the decision was authored. */
  source: string;
  scope: PromotionScope;
  /** What the receipt explicitly does NOT authorise. */
  withheld: string[];
  statement: string;
  /**
   * Earlier receipt whose SCOPE this one narrows or re-attributes. The earlier
   * receipt is never edited or deleted; it stands as history.
   */
  corrects?: string;
}


export const SEED_PROMOTION_RECEIPTS: readonly SeedPromotionReceipt[] = [
  {
    id: "PROM-DIAMOND-2026-09-08",
    seedId: "seed.diamond-runtime-expansion",
    decidedAt: "2026-09-08",
    decisionActor: "Jarrod Cobb",
    continuingSteward: "Endless Technologies",
    source: "User-authored authorisation, 2026-09-08 09:47 UTC",
    scope: "bounded_actionable_interface",
    withheld: [
      "Commercial authority",
      "Expansion beyond the existing defensive security boundary",
      "Threshold Guardian runtime authority",
      "Any probe tier above the existing MAX_PERMITTED_TIER",
    ],
    statement:
      "Diamond is promoted from deferred seed to an actionable interface within Atlas, at its existing bounded defensive scope. Attestation, authorised targets and recorded refusals remain unchanged.",
  },
  {
    id: "PROM-HUD-2026-09-08",
    seedId: "seed.wearable-hud",
    decidedAt: "2026-09-08",
    decisionActor: "Jarrod Cobb",
    continuingSteward: "Endless Technologies",
    source: "User-authored authorisation, 2026-09-08 09:47 UTC",
    scope: "rendered_interface_only",
    withheld: [
      "AR / glasses embodiment, which remains a deferred successor seed",
      "Camera, recognition, tracking or hidden capture of any kind",
      "Autonomous action — handoff stays human-confirmed",
      "Any device or hardware integration",
    ],
    statement:
      "The Eyes HUD is promoted from deferred seed to a rendered read-only interface with explicit desktop and mobile device views. The AR glasses embodiment is listed as coming soon and stays deferred.",
  },
  {
    id: "PROM-DIAMOND-IFACE-2026-09-09",
    seedId: "seed.diamond-bounded-interface",
    decidedAt: "2026-09-09",
    decisionActor: "Jarrod Cobb",
    continuingSteward: "Endless Technologies",
    source: "User-authored correction, 2026-09-09 01:03 UTC",
    scope: "identity_correction",
    corrects: "PROM-DIAMOND-2026-09-08",
    withheld: [
      "Runtime expansion of Diamond beyond its existing bounded defensive scope",
      "Commercial authority",
      "Threshold Guardian runtime authority",
      "New permission, spending or agentic authority of any kind",
      "Any probe tier above the existing MAX_PERMITTED_TIER",
    ],
    statement:
      "The bounded Diamond interface inside Atlas is authorised preview functionality and is recorded under its own identity, seed.diamond-bounded-interface. The earlier receipt PROM-DIAMOND-2026-09-08 is preserved unedited as history; it is re-attributed in scope, not deleted. seed.diamond-runtime-expansion returns to deferred standing with no runtime authorisation.",
  },
  {
    id: "PROM-COUNCIL-2026-09-14",
    seedId: "seed.council-v0",
    decidedAt: "2026-09-14",
    decisionActor: "Jarrod Cobb",
    continuingSteward: "Endless Technologies",
    source: "User-authored authorisation, 2026-09-14",
    scope: "bounded_actionable_interface",
    withheld: [
      "Any authority over Atlas, the repository, deployment or security actions",
      "Any provider, credential or transport beyond the already-evidenced Lovable AI Gateway path",
      "Activation or reinterpretation of seed.ethical-review-panel or seed.mythic-senate, which are different things and stay exactly as they are",
      "Data mutation, impersonation, spending beyond existing Cloud budget controls",
      "Any binding for a seat name that the repository does not already evidence",
    ],
    statement:
      "Council/v0 is authorised as a separately recorded bounded implementation: an advisory table of provider-independent seats with one evidenced live transport. It is NOT a promotion of any deferred seed and is not equivalent to the Ethical Review Panel or the Mythic Senate. Seats without an evidenced transport remain declared or unavailable and cannot emit a reply.",
  },
] as const;

export function promotionForSeed(seedId: string): SeedPromotionReceipt | undefined {
  return SEED_PROMOTION_RECEIPTS.find((r) => r.seedId === seedId);
}

/** Every receipt naming this seed, oldest first. History is never dropped. */
export function promotionsForSeed(seedId: string): SeedPromotionReceipt[] {
  return SEED_PROMOTION_RECEIPTS.filter((r) => r.seedId === seedId);
}

/** The receipt a later decision narrowed or re-attributed, if any. */
export function correctingReceipt(receiptId: string): SeedPromotionReceipt | undefined {
  return SEED_PROMOTION_RECEIPTS.find((r) => r.corrects === receiptId);
}
