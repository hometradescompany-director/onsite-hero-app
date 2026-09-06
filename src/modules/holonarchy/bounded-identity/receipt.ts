// RC-HUB-001 resolution receipt.
//
// APPEND-ONLY. The original claim in ledger.ts is not edited, moved, rewritten
// or superseded. This receipt references it and preserves the chain:
//   original claim → contradiction → proposed transformation → compatibility
//   evidence → rollback evidence → resolution outcome.

import { CONTRADICTIONS } from "../contradictions";
import { LEDGER } from "../ledger";
import { absent, type Field } from "../types";
import { runCompatibilityHarness } from "./harness";
import { HOLON_CORE_NAME, HOLON_CORE_VERSION, NOT_IMPLEMENTED_LABEL, type ResolutionReceipt } from "./types";

export const RESOLUTION_RECEIPT_ID = "RES-RC-HUB-001-2026-09-05" as const;
export const RESOLUTION_AT = "2026-09-05T00:00:00.000Z" as const;

/** The original claim, read (never mutated) from the canonical ledger. */
export function originalClaim() {
  const claim = LEDGER.find((c) => c.id === "RC-HUB-001");
  if (!claim) throw new Error("RC-HUB-001 not found in the canonical ledger.");
  return claim;
}

/**
 * Steward lookup. If the repository declares no steward for RC-HUB-001, the
 * absence is typed and the outcome is forced to `unresolved`. No steward is
 * invented to let the pass complete.
 */
function stewardOf(): Field<string> {
  return originalClaim().steward;
}

export function buildResolutionReceipt(at: string = RESOLUTION_AT): ResolutionReceipt {
  const claim = originalClaim();
  const harness = runCompatibilityHarness();
  const steward = stewardOf();
  const decisionActor: Field<string> = absent(
    "not-yet-declared",
    "No decision actor or ratifying authority is declared in the repository for constitutional resolutions.",
  );

  const withheld: string[] = [];
  if (steward.kind === "unknown") {
    withheld.push(
      "No established steward is declared for RC-HUB-001; a stewardship absence is typed rather than filled, so resolution cannot advance to implementation review.",
    );
  }
  if (decisionActor.kind === "unknown") {
    withheld.push("No decision actor or ratifying authority exists in the repository to record the resolution against.");
  }
  if (!harness.allPassed) {
    withheld.push("One or more compatibility checks failed; see the compatibility table.");
  }
  if (harness.rollback.outcome !== "restored_equivalent") {
    withheld.push("Rollback did not restore an equivalent before-state.");
  }

  const outcome: ResolutionReceipt["outcome"] = withheld.length === 0 ? "resolved_for_implementation_review" : "unresolved";

  const protections = claim.mustNotBeSupersededBy.map((protection) => ({
    protection,
    // Upheld: no Hub parentage is inferred anywhere in this pass; unobserved
    // ancestry stays `status-unknown`, and no identity self-parents.
    upheld: harness.identities.every((i) => i.hubAncestryHonest) &&
      harness.identities.filter((i) => !i.isHub).every((i) => i.core.parentHubRef.kind === "unknown"),
  }));

  return {
    receiptId: RESOLUTION_RECEIPT_ID,
    claimId: "RC-HUB-001",
    predecessorEvidence: [
      "src/modules/holonarchy/ledger.ts#RC-HUB-001 (original claim, preserved verbatim)",
      "src/modules/holonarchy/contradictions.ts#cq.hub-universal",
      "src/modules/holonarchy/migration.ts#mig.hub.generalise",
      "docs/integration/reconciliation-part-three-rehearsal-2026-09-03.md",
    ],
    governingEvidence: [
      "src/atlas/core.ts — 'Every Hub owns exactly one Core'",
      "src/witness/core/identity.ts — bounded identity with no Hub",
      "src/cropzero/sdk.ts — bounded identity with no Hub",
      "mem/doctrine/a1-a1-perspective-lock.md — identity model that does not require Hub parentage",
    ],
    proposedPrimitive: `${HOLON_CORE_NAME} ${HOLON_CORE_VERSION} — bounded PROJECTION over existing identity, parentage, stewardship, provenance, ownership, relationship and capability concepts; not a new primitive and supersedes nothing (src/modules/holonarchy/bounded-identity/types.ts)`,
    preservedHubSpecialisation:
      "HubCore is unchanged. Compatibility is provided by an adapter (holonCoreFromHubCore); src/atlas/core.ts is read-only to this pass.",
    identitiesTested: harness.identities,
    compatibility: harness.checks,
    rollback: harness.rollback,
    evidenceFor: [
      "Seven representative identities are representable through the neutral contract with no invented fields.",
      `${harness.identities.filter((i) => !i.isHub).length} of ${harness.identities.length} require no Hub ancestry and carry a typed 'status-unknown' absence rather than a claim of nonexistence.`,
      "The genuine Hub (htc) projects through the same view while retaining its Hub-specific declaration, recording affiliation to itself rather than self-parentage.",
      "The rollback exercise restored a digest-identical before-state.",
    ],
    evidenceAgainst: [
      "The neutral contract has been exercised against snapshots only; no production identity record has been migrated through it.",
      "Witness and CropZero were named in the original claim but are not yet promoted HolonRecords, so they were validated only indirectly.",
    ],
    contradictionsRemaining: CONTRADICTIONS.filter((c) => c.claimRefs.includes("RC-HUB-001")).map((c) => c.id),
    typedAbsences: [
      { kind: "not-yet-declared", subject: "steward of RC-HUB-001", note: "No steward assigned to this claim in the canonical ledger." },
      { kind: "not-yet-declared", subject: "decision actor", note: "No ratifying authority declared for constitutional resolutions." },
      { kind: "status-unknown", subject: "Hub ancestry of non-Hub identities", note: "Not observed in the inspected sources; typed, never filled, and never strengthened into nonexistence." },
      { kind: "not-yet-declared", subject: "continuity horizon of several subjects", note: "Carried through unchanged from the canonical source." },
    ],
    steward,
    decisionActor,
    authorityBefore: "inspection_only",
    authorityAfter: "inspection_only",
    mustNotBeSupersededByChecks: protections,
    implementationAuthority: "inspection_only",
    outcome,
    withheldReasons: withheld,
    createdAt: at,
    label: NOT_IMPLEMENTED_LABEL,
  };
}

/** Which state governs current architectural review — historical or resolved. */
export function governingState(receipt: ResolutionReceipt): "original_claim" | "resolution_receipt" {
  return receipt.outcome === "resolved_for_implementation_review" ? "resolution_receipt" : "original_claim";
}
