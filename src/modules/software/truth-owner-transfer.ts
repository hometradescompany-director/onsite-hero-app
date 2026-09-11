// Canonical truth-owner transfer — moving ownership, not copying truth.
//
// Extraction of a bounded system does not, by itself, move canonical truth
// ownership. This module states what a transfer requires and refuses to let a
// copy be mistaken for a handover. It is a pure evaluator: no storage, no
// events, no authority.

export type TruthOwner = "atlas" | "product" | "external";

export type TransferOutcome =
  /** Ownership moved; exactly one canonical owner remains. */
  | "transferred"
  /** Bytes exist in two places; canonical ownership did NOT move. */
  | "duplicated_not_transferred"
  /** Fail-closed: the transfer was not evidenced. */
  | "refused";

export interface TransferProposal {
  subjectId: string;
  from: TruthOwner;
  to: TruthOwner;
  /** Named human or steward accountable for the handover. */
  decidedBy: string | null;
  decidedAt: string | null;
  /** Where the decision is recorded. */
  provenanceRef: string | null;
  /** The prior owner must stop being canonical, not merely stop being used. */
  priorOwnerRelinquished: boolean;
  /** Readers must be redirected, or two canonical truths exist in practice. */
  readersRepointed: boolean;
  /** A copy exists at the destination. Necessary, never sufficient. */
  copyExistsAtDestination: boolean;
}

export interface TransferJudgement {
  outcome: TransferOutcome;
  refusals: string[];
  satisfied: string[];
  statement: string;
  /** Canonical owner AFTER this judgement; unchanged unless transferred. */
  canonicalOwnerAfter: TruthOwner;
}

export function evaluateTruthOwnerTransfer(p: TransferProposal): TransferJudgement {
  const refusals: string[] = [];
  const satisfied: string[] = [];

  if (p.from === p.to) refusals.push("Source and destination owners are identical; nothing to transfer.");
  if (!p.decidedBy?.trim()) refusals.push("No named decision actor. Ownership never moves anonymously.");
  if (!p.decidedAt?.trim()) refusals.push("No decision time recorded.");
  if (!p.provenanceRef?.trim()) refusals.push("No provenance reference for the transfer decision.");
  if (!p.copyExistsAtDestination) refusals.push("No copy exists at the destination; there is nothing to own.");
  if (!p.priorOwnerRelinquished) refusals.push("The prior owner has not relinquished canonical standing.");
  if (!p.readersRepointed) refusals.push("Readers still resolve to the prior owner.");

  if (refusals.length === 0) {
    satisfied.push(`Ownership of '${p.subjectId}' moved from ${p.from} to ${p.to} with recorded provenance.`);
    return {
      outcome: "transferred",
      refusals,
      satisfied,
      canonicalOwnerAfter: p.to,
      statement: `Canonical truth ownership of '${p.subjectId}' transferred to ${p.to}.`,
    };
  }

  if (p.copyExistsAtDestination) {
    satisfied.push("A copy exists at the destination and is preserved as a copy.");
    return {
      outcome: "duplicated_not_transferred",
      refusals,
      satisfied,
      canonicalOwnerAfter: p.from,
      statement: `A copy of '${p.subjectId}' exists at ${p.to}, but canonical truth ownership remains with ${p.from}. Duplication is not transfer.`,
    };
  }

  return {
    outcome: "refused",
    refusals,
    satisfied,
    canonicalOwnerAfter: p.from,
    statement: `Transfer of '${p.subjectId}' refused; canonical ownership remains with ${p.from}.`,
  };
}
