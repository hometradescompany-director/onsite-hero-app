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
] as const;

export function promotionForSeed(seedId: string): SeedPromotionReceipt | undefined {
  return SEED_PROMOTION_RECEIPTS.find((r) => r.seedId === seedId);
}
