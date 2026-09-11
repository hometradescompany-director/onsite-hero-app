// Recipient standing — three separable questions kept separate:
//   1. delivery    — did the package reach the recipient?
//   2. disposition — what did the recipient DECIDE about it?
//   3. activation  — did the recipient then switch it on?
// None of the three may be inferred from another. A delivered gift is not an
// accepted one; an accepted one is not an activated one.
import type {
  ActivationState,
  ChimneyState,
  DeliveryReceipt,
  DistributionManifest,
  RecipientDisposition,
  RecipientStanding,
} from "../types";

/**
 * Derive per-recipient standing. Chimney reports are the ONLY source of
 * activation; absent one, activation stays `pending` rather than being guessed
 * from an acceptance.
 */
export function recipientStandings(
  manifest: DistributionManifest,
  receipts: DeliveryReceipt[],
  chimneys: ChimneyState[] = [],
): RecipientStanding[] {
  const byRecipient = new Map<string, DeliveryReceipt>();
  for (const r of receipts) byRecipient.set(r.recipientId, r);
  const chimneyByRecipient = new Map<string, ChimneyState>();
  for (const c of chimneys) chimneyByRecipient.set(c.recipientId, c);

  return manifest.gifts.map((gift) => {
    const receipt = byRecipient.get(gift.recipientId);
    const chimney = chimneyByRecipient.get(gift.recipientId);

    let disposition: RecipientDisposition;
    let dispositionBasis: string;
    let rejectionReason: string | null = null;

    if (gift.state === "not_applicable" || gift.state === "excluded") {
      disposition = "not_applicable";
      dispositionBasis = `Gift state "${gift.state}": no decision is owed by this recipient.`;
    } else if (!receipt) {
      disposition = "outstanding";
      dispositionBasis = "No receipt reported. Silence is not a decision.";
    } else if (receipt.outcome === "accepted") {
      disposition = "accepted";
      dispositionBasis = `Recipient reported acceptance at ${receipt.at}.`;
    } else if (receipt.outcome === "declined") {
      disposition = "rejected_with_reason";
      rejectionReason = receipt.note ?? "no reason recorded";
      dispositionBasis = `Recipient declined at ${receipt.at}.`;
    } else if (receipt.outcome === "opened_later") {
      disposition = "deferred";
      dispositionBasis = `Received at ${receipt.at}, decision deliberately postponed. Receiving is not accepting.`;
    } else {
      disposition = "outstanding";
      dispositionBasis = `Delivery failed at ${receipt.at}; no decision could be made.`;
    }

    let activation: ActivationState;
    let activationBasis: string;
    if (disposition === "not_applicable") {
      activation = "not_applicable";
      activationBasis = "Nothing to activate.";
    } else if (receipt?.outcome === "failed") {
      activation = "failed";
      activationBasis = `Delivery failed at ${receipt.at}; activation never became possible.`;
    } else if (!chimney) {
      activation = "pending";
      activationBasis =
        "No chimney report. Activation is self-reported by the recipient and is never inferred from acceptance.";
    } else if (chimney.activated) {
      activation = "activated";
      activationBasis = `Recipient self-reported activation at ${chimney.reportedAt}.`;
    } else if (chimney.problems.length > 0) {
      activation = "failed";
      activationBasis = `Chimney reported problems at ${chimney.reportedAt}: ${chimney.problems.join("; ")}`;
    } else {
      activation = "pending";
      activationBasis = `Chimney reported at ${chimney.reportedAt} with activation not yet performed.`;
    }

    return {
      recipientId: gift.recipientId,
      recipientName: gift.recipientName,
      delivery: gift.state,
      disposition,
      dispositionBasis,
      rejectionReason,
      activation,
      activationBasis,
    };
  });
}

/** Recipients grouped by disposition. Convenience view; no new truth. */
export function byDisposition(
  standings: RecipientStanding[],
): Record<RecipientDisposition, string[]> {
  const out: Record<RecipientDisposition, string[]> = {
    accepted: [],
    deferred: [],
    rejected_with_reason: [],
    outstanding: [],
    not_applicable: [],
  };
  for (const s of standings) out[s.disposition].push(s.recipientId);
  return out;
}

/** Recipients grouped by activation. Convenience view; no new truth. */
export function byActivation(
  standings: RecipientStanding[],
): Record<ActivationState, string[]> {
  const out: Record<ActivationState, string[]> = {
    pending: [],
    activated: [],
    failed: [],
    not_applicable: [],
  };
  for (const s of standings) out[s.activation].push(s.recipientId);
  return out;
}
