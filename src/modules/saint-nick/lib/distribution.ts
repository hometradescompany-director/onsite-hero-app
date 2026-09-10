// Saint Nick Protocol — distribution planning. Pure functions only.
//
// Nothing here writes, emits or delivers. It produces a manifest: what each
// recipient would receive, what is withheld from it, and why. Delivery itself
// is an act performed elsewhere and proven by a receipt from the recipient.

import type {
  DeliveryLedger,
  DeliveryReceipt,
  DeliveryState,
  Development,
  DistributionManifest,
  Gift,
  Recipient,
  WithheldFacet,
} from "../types";

/** States in which a recipient cannot open a gift now. */
const DEFERRED_STATES = new Set(["sleeping", "migrating"]);

function stateFor(recipient: Recipient, grantedCount: number): DeliveryState {
  if (recipient.state === "quarantined") return "excluded";
  if (grantedCount === 0) return "not_applicable";
  if (recipient.state === "slow_arrival") return "marker_only";
  if (DEFERRED_STATES.has(recipient.state)) return "deferred";
  return "ready";
}

function noteFor(recipient: Recipient, state: DeliveryState, granted: number, withheld: number): string {
  switch (state) {
    case "excluded":
      return `${recipient.name} is quarantined. Nothing is delivered until it is cleared.`;
    case "not_applicable":
      return `Nothing in this development concerns ${recipient.name}. ${withheld} facet(s) were not applicable.`;
    case "marker_only":
      return `${recipient.name} arrives slowly. It receives a migration marker; the ${granted} facet(s) remain available on request.`;
    case "deferred":
      return `${recipient.name} is ${recipient.state}. ${granted} facet(s) are held for deferred opening.`;
    default:
      return `${recipient.name} may open ${granted} facet(s) now. ${withheld} withheld.`;
  }
}

/**
 * Translate an accepted development into recipient-appropriate gifts.
 *
 * A facet reaches a recipient only when all three hold:
 *   1. the recipient is not excluded from that facet,
 *   2. the recipient already holds the required capability,
 *   3. the recipient can accept that gift kind at all.
 *
 * Everything else is withheld with a stated reason. Saint Nick does not
 * replace local authority — it delivers only what can be received.
 */
export function planDistribution(
  development: Development,
  recipients: Recipient[],
): DistributionManifest {
  const gifts: Gift[] = recipients.map((recipient) => {
    const granted: Gift["granted"] = [];
    const withheld: WithheldFacet[] = [];
    const unsafe = new Set(recipient.unsafeFacets ?? []);

    for (const consequence of development.consequences) {
      if (recipient.state === "quarantined") {
        withheld.push({ facet: consequence.facet, reason: "recipient_quarantined" });
        continue;
      }
      if (unsafe.has(consequence.facet)) {
        withheld.push({ facet: consequence.facet, reason: "unsafe_for_recipient" });
        continue;
      }
      if (!recipient.capabilities.includes(consequence.requiresCapability)) {
        withheld.push({ facet: consequence.facet, reason: "lacks_capability" });
        continue;
      }
      if (!recipient.accepts.includes(consequence.giftKind)) {
        withheld.push({ facet: consequence.facet, reason: "cannot_accept_gift_kind" });
        continue;
      }
      granted.push(consequence);
    }

    const state = stateFor(recipient, granted.length);
    return {
      recipientId: recipient.id,
      recipientName: recipient.name,
      state,
      granted,
      withheld,
      note: noteFor(recipient, state, granted.length, withheld.length),
    };
  });

  const count = (s: DeliveryState) => gifts.filter((g) => g.state === s).length;

  return {
    developmentId: development.id,
    title: development.title,
    origin: development.origin,
    acceptedAt: development.acceptedAt,
    gifts,
    summary: {
      recipients: gifts.length,
      ready: count("ready"),
      deferred: count("deferred"),
      markerOnly: count("marker_only"),
      excluded: count("excluded"),
      notApplicable: count("not_applicable"),
      facetsGranted: gifts.reduce((n, g) => n + g.granted.length, 0),
      facetsWithheld: gifts.reduce((n, g) => n + g.withheld.length, 0),
    },
  };
}

/**
 * Fold recipient-supplied receipts into a delivery ledger.
 * Delivery is proven by the recipient, never assumed by the sender.
 * Excluded and not-applicable recipients owe nothing.
 */
export function reconcileDelivery(
  manifest: DistributionManifest,
  receipts: DeliveryReceipt[],
): DeliveryLedger {
  const owed = manifest.gifts.filter(
    (g) => g.state !== "excluded" && g.state !== "not_applicable",
  );
  const byRecipient = new Map<string, DeliveryReceipt>();
  for (const r of receipts) {
    // Last report wins; earlier reports remain in the caller's ledger.
    byRecipient.set(r.recipientId, r);
  }

  const accepted: string[] = [];
  const openedNotAccepted: string[] = [];
  const declined: string[] = [];
  const failed: string[] = [];
  const outstanding: string[] = [];

  for (const gift of owed) {
    const receipt = byRecipient.get(gift.recipientId);
    if (!receipt) {
      outstanding.push(gift.recipientId);
      continue;
    }
    if (receipt.outcome === "accepted") {
      accepted.push(gift.recipientId);
    } else if (receipt.outcome === "opened_later") {
      // Received, undecided. Counting this as acceptance would manufacture a
      // decision the recipient has not made.
      openedNotAccepted.push(gift.recipientId);
    } else if (receipt.outcome === "declined") {
      declined.push(gift.recipientId);
    } else {
      failed.push(gift.recipientId);
    }
  }

  return {
    developmentId: manifest.developmentId,
    outstanding,
    accepted,
    openedNotAccepted,
    declined,
    failed,
    complete: outstanding.length === 0,
    decided: outstanding.length === 0 && openedNotAccepted.length === 0,
  };
}

/** Every facet withheld across the manifest, grouped by reason. */
export function withheldByReason(
  manifest: DistributionManifest,
): Record<WithheldFacet["reason"], string[]> {
  const out: Record<WithheldFacet["reason"], string[]> = {
    lacks_capability: [],
    cannot_accept_gift_kind: [],
    unsafe_for_recipient: [],
    recipient_quarantined: [],
  };
  for (const gift of manifest.gifts) {
    for (const w of gift.withheld) {
      out[w.reason].push(`${gift.recipientId}:${w.facet}`);
    }
  }
  return out;
}
