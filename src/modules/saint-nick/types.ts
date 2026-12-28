// Saint Nick Protocol — types. Declarative only.
//
// A distribution is a *proposal to deliver*, never an act of authority.
// Every recipient keeps local authority: it receives only the portion it is
// permitted and capable of accepting, and it may decline what it receives.

/** What a recipient is able to receive, in ascending order of intrusiveness. */
export type GiftKind =
  | "notification" // "this happened" — no local change required
  | "migration_marker" // "something changed; catch up when you wake"
  | "decision_rule" // new rule for a planning organ
  | "schema" // structural change to a registry
  | "capability"; // new permitted action

/** Operational state of a recipient at distribution time. */
export type RecipientState =
  | "awake" // can open now
  | "sleeping" // deferred opening
  | "slow_arrival" // may receive only a marker
  | "migrating" // mid-change; defer
  | "quarantined"; // excluded until cleared

export interface Recipient {
  id: string;
  name: string;
  /** Registry, console, hub, module, organ — descriptive, not enumerated. */
  kind: string;
  state: RecipientState;
  /** Capabilities the recipient currently holds. */
  capabilities: string[];
  /** Gift kinds this recipient is capable of accepting at all. */
  accepts: GiftKind[];
  /**
   * Consequence facets this recipient must never receive, regardless of
   * capability. Incompatible or unsafe — an explicit exclusion list.
   */
  unsafeFacets?: string[];
}

/** One consequence of an accepted development, in deliverable form. */
export interface Consequence {
  /** Stable id for the facet of the development, e.g. "provenance-column". */
  facet: string;
  /** How this consequence must arrive to be usable. */
  giftKind: GiftKind;
  /** Capability the recipient must already hold to accept it. */
  requiresCapability: string;
  /** One line describing what the recipient actually gets. */
  payload: string;
  /** Which Atlas organ this consequence lands in. Drives reach. */
  organ?: string;
  /** Speed of the receiving system. Multiple speeds means coordination. */
  speed?: SystemSpeed;
  /** identity | permissions | auditability | provenance | interpretation. */
  continuityDimensions?: string[];
}

/**
 * Why a development is at stage "accepted". Acceptance is a decision made by a
 * named authority at a moment in time, with a provenance reference that can be
 * inspected afterwards. Without it, "accepted" is an unsourced assertion.
 */
export interface AcceptanceDecision {
  decidedBy: string;
  decidedAt: string;
  /** The authority basis under which the decision was made. */
  basis: string;
  /** Where the decision itself is recorded (receipt id, ledger id, doc path). */
  provenanceRef: string;
}

export interface Development {
  id: string;
  title: string;
  /** Why this was accepted — provenance travels with the gift. */
  origin: string;
  acceptedAt: string;
  /** Where this sits on the promotion boundary. Only "accepted" may be sealed. */
  stage: PromotionStage;
  consequences: Consequence[];
  /**
   * Required whenever `stage === "accepted"`. Absent acceptance provenance
   * fails closed: the development cannot be sealed or distributed.
   */
  acceptance?: AcceptanceDecision;
}

/**
 * What the recipient DECIDED about the gift. Distinct from whether the gift was
 * delivered, and distinct from whether the recipient later switched it on.
 */
export type RecipientDisposition =
  | "accepted"
  | "deferred" // received, decision deliberately postponed
  | "rejected_with_reason"
  | "outstanding" // no decision reported yet
  | "not_applicable"; // nothing in this development concerns the recipient

/** What the recipient DID after deciding. Never inferred from disposition. */
export type ActivationState =
  | "pending"
  | "activated"
  | "failed"
  | "not_applicable";

export interface RecipientStanding {
  recipientId: string;
  recipientName: string;
  delivery: DeliveryState;
  disposition: RecipientDisposition;
  /** Why the disposition reads as it does — never an inference. */
  dispositionBasis: string;
  /** Present only for rejected_with_reason; the recipient's own stated reason. */
  rejectionReason: string | null;
  activation: ActivationState;
  activationBasis: string;
}

export type DeliveryState =
  | "ready" // may be opened now
  | "deferred" // recipient asleep or migrating; opens later
  | "marker_only" // slow arrival: told that something changed, nothing more
  | "excluded" // unsafe or quarantined
  | "not_applicable"; // nothing in this development concerns the recipient

export interface WithheldFacet {
  facet: string;
  reason:
    | "lacks_capability"
    | "cannot_accept_gift_kind"
    | "unsafe_for_recipient"
    | "recipient_quarantined";
}

export interface Gift {
  recipientId: string;
  recipientName: string;
  state: DeliveryState;
  /** What this recipient is actually permitted and capable of receiving. */
  granted: Consequence[];
  /** What was deliberately not sent, and why. Never silent. */
  withheld: WithheldFacet[];
  /** Human-readable statement of the delivery decision. */
  note: string;
}

export interface DistributionManifest {
  developmentId: string;
  title: string;
  origin: string;
  acceptedAt: string;
  gifts: Gift[];
  /** Counts, derived — never stored. */
  summary: {
    recipients: number;
    ready: number;
    deferred: number;
    markerOnly: number;
    excluded: number;
    notApplicable: number;
    facetsGranted: number;
    facetsWithheld: number;
  };
}

/** Proof of delivery, supplied by the recipient — never assumed by the sender. */
export interface DeliveryReceipt {
  recipientId: string;
  /** accepted = opened and applied. declined = local authority refused. */
  outcome: "accepted" | "declined" | "opened_later" | "failed";
  at: string;
  note?: string;
}

export interface DeliveryLedger {
  developmentId: string;
  outstanding: string[];
  /** Reported `accepted`: opened AND applied by the receiving authority. */
  accepted: string[];
  /**
   * Reported `opened_later`: delivered and received, decision not yet made.
   * Receiving a gift is not accepting it, and accepting it is not activating
   * it. This bucket is deliberately NOT folded into `accepted`.
   */
  openedNotAccepted: string[];
  declined: string[];
  failed: string[];
  /** True only when every non-excluded recipient has reported. */
  complete: boolean;
  /** True only when every owed recipient reached a terminal decision. */
  decided: boolean;
}

// ---------------------------------------------------------------------------
// Promotion boundary, reach, the sealed package, and the chimney.
// ---------------------------------------------------------------------------

/**
 * Discovery → Candidate → Tested → Accepted → Saint Nick Eligible →
 * Packaged → Distributed → Reconciled. The sleigh departs only from accepted.
 */
export type PromotionStage =
  | "discovery"
  | "candidate"
  | "tested"
  | "accepted"
  | "saint_nick_eligible"
  | "packaged"
  | "distributed"
  | "reconciled";

/** How fast the receiving system moves. Multiple speeds means coordination. */
export type SystemSpeed = "realtime" | "operational" | "slow" | "archival" | "dormant";

/** Reach is derived from declared consequences, never from files changed. */
export interface ReachProfile {
  organs: string[];
  speeds: SystemSpeed[];
  /** Touches identity, permissions, auditability, provenance or interpretation. */
  continuityCritical: boolean;
  facets: number;
}

export interface EligibilityVerdict {
  eligible: boolean;
  stage: PromotionStage;
  reach: ReachProfile;
  /** Why it crosses the threshold. */
  reasons: string[];
  /** Why it does not. Empty when eligible. */
  blockers: string[];
}

/** Every exclusion is named, scoped and reasoned. Never a silent omission. */
export interface ExceptionEntry {
  recipientId: string;
  recipientName: string;
  scope: "recipient" | "facet";
  facet: string | null;
  reason: WithheldFacet["reason"];
  note: string;
}

/** The sleigh manifest: the frozen plan, sealed before the midnight passage. */
export interface SaintNickDistribution {
  distributionId: string;
  originatingDevelopment: string;
  acceptanceAuthority: string;
  doctrineBasis: string[];
  affectedDomains: string[];
  recipientManifest: DistributionManifest;
  giftVariants: GiftKind[];
  dependencyRequirements: string[];
  activationConditions: string[];
  deliveryWindow: { opensAt: string; closesAt: string };
  verificationRules: string[];
  rollbackPackage: string[];
  exceptionRegistry: ExceptionEntry[];
  continuityRecord: {
    acceptedAt: string;
    sealedReach: ReachProfile;
    eligibilityReasons: string[];
  };
  stage: PromotionStage;
}

/** Permanent record of what changed, where, when, why, under whose authority. */
export interface ThankYouLedger {
  distributionId: string;
  developmentId: string;
  authority: string;
  doctrineBasis: string[];
  reconciledAt: string;
  delivered: string[];
  /** Recipient reported opening, but has not decided or activated. */
  openedNotAccepted: string[];
  declined: string[];
  failed: string[];
  stillOutstanding: string[];
  exceptions: ExceptionEntry[];
  complete: boolean;
  /** All owed recipients have reached a terminal decision. */
  decided: boolean;
  stage: PromotionStage;
  note: string;
}

export interface GiftValidation {
  valid: boolean;
  gift: Gift | null;
  problems: string[];
}

/** A child system's own account of where it stands. Self-reported, always. */
export interface ChimneyState {
  distributionId: string;
  recipientId: string;
  localVersion: string;
  hasGift: boolean;
  giftState: DeliveryState | null;
  grantedFacets: string[];
  withheldFacets: string[];
  valid: boolean;
  problems: string[];
  activated: boolean;
  reportedAt: string;
}
