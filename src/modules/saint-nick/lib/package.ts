// Saint Nick Protocol — the sleigh manifest. Pure functions only.
//
// Freezes the exact distribution plan: dependencies, versions, activation
// conditions, delivery window, verification rules, rollback paths, exceptions
// and the continuity record. Nothing here delivers anything.

import type {
  DeliveryLedger,
  DistributionManifest,
  Development,
  EligibilityVerdict,
  ExceptionEntry,
  Recipient,
  SaintNickDistribution,
  ThankYouLedger,
} from "../types";
import { assessEligibility } from "./eligibility";
import { planDistribution } from "./distribution";

export interface SealOptions {
  distributionId: string;
  acceptanceAuthority: string;
  doctrineBasis: string[];
  deliveryWindow: { opensAt: string; closesAt: string };
  /** Version the recipient must already be at to open the gift. */
  dependencyRequirements?: string[];
  /** Conditions a recipient must satisfy locally before activation. */
  activationConditions?: string[];
  /** How a recipient proves the gift is working. */
  verificationRules?: string[];
  /** How the gift is undone if it is not. */
  rollbackPackage?: string[];
}

/**
 * Workshop packaging + sleigh manifest. Refuses to seal a development that is
 * not Saint Nick eligible: the verdict travels with the refusal so the reason
 * is legible rather than a silent no-op.
 */
export function sealDistribution(
  development: Development,
  recipients: Recipient[],
  options: SealOptions,
): { sealed: SaintNickDistribution | null; eligibility: EligibilityVerdict } {
  const eligibility = assessEligibility(development);
  if (!eligibility.eligible) return { sealed: null, eligibility };

  const manifest = planDistribution(development, recipients);

  // The exception registry is derived from the manifest, never hand-kept:
  // every excluded recipient and every withheld facet is named with a reason.
  const exceptions: ExceptionEntry[] = [];
  for (const gift of manifest.gifts) {
    if (gift.state === "excluded") {
      exceptions.push({
        recipientId: gift.recipientId,
        recipientName: gift.recipientName,
        scope: "recipient",
        facet: null,
        reason: "recipient_quarantined",
        note: gift.note,
      });
    }
    for (const w of gift.withheld) {
      if (gift.state === "excluded") continue; // already recorded at recipient scope
      exceptions.push({
        recipientId: gift.recipientId,
        recipientName: gift.recipientName,
        scope: "facet",
        facet: w.facet,
        reason: w.reason,
        note: `${w.facet} withheld from ${gift.recipientName}: ${w.reason.replace(/_/g, " ")}.`,
      });
    }
  }

  return {
    eligibility,
    sealed: {
      distributionId: options.distributionId,
      originatingDevelopment: development.id,
      acceptanceAuthority: options.acceptanceAuthority,
      doctrineBasis: options.doctrineBasis,
      affectedDomains: eligibility.reach.organs,
      recipientManifest: manifest,
      giftVariants: [...new Set(development.consequences.map((c) => c.giftKind))],
      dependencyRequirements: options.dependencyRequirements ?? [],
      activationConditions: options.activationConditions ?? [],
      deliveryWindow: options.deliveryWindow,
      verificationRules: options.verificationRules ?? [],
      rollbackPackage: options.rollbackPackage ?? [],
      exceptionRegistry: exceptions,
      continuityRecord: {
        acceptedAt: development.acceptedAt,
        sealedReach: eligibility.reach,
        eligibilityReasons: eligibility.reasons,
      },
      stage: "packaged",
    },
  };
}

/** Is the coordinated passage open at this instant? Bounded window, always. */
export function windowState(
  sealed: SaintNickDistribution,
  now: string,
): "before" | "open" | "closed" {
  const t = Date.parse(now);
  if (t < Date.parse(sealed.deliveryWindow.opensAt)) return "before";
  if (t > Date.parse(sealed.deliveryWindow.closesAt)) return "closed";
  return "open";
}

/**
 * Morning reconciliation → the Thank-You Ledger: a permanent record of what
 * changed, where, when, why and under whose authority. Divergence (declined,
 * failed, still-outstanding) is recorded as fact, not as failure to be hidden.
 */
export function thankYouLedger(
  sealed: SaintNickDistribution,
  delivery: DeliveryLedger,
  reconciledAt: string,
): ThankYouLedger {
  const owed =
    delivery.accepted.length +
    delivery.openedNotAccepted.length +
    delivery.declined.length +
    delivery.failed.length +
    delivery.outstanding.length;
  const reported = owed - delivery.outstanding.length;

  return {
    distributionId: sealed.distributionId,
    developmentId: sealed.originatingDevelopment,
    authority: sealed.acceptanceAuthority,
    doctrineBasis: sealed.doctrineBasis,
    reconciledAt,
    delivered: delivery.accepted,
    openedNotAccepted: delivery.openedNotAccepted,
    declined: delivery.declined,
    failed: delivery.failed,
    stillOutstanding: delivery.outstanding,
    exceptions: sealed.exceptionRegistry,
    complete: delivery.complete,
    decided: delivery.decided,
    stage: delivery.decided ? "reconciled" : reported > 0 ? "distributed" : "packaged",
    note: delivery.decided
      ? `All ${owed} owed recipients reported. ${delivery.accepted.length} accepted, ${delivery.declined.length} declined within their lawful boundary, ${delivery.failed.length} failed.`
      : `${delivery.outstanding.length} of ${owed} recipients have not reported; ${delivery.openedNotAccepted.length} reported but remain undecided. The passage stays open in the record until all owed recipients decide.`,
  };
}
