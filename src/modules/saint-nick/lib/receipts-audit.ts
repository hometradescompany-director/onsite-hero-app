// Saint Nick Protocol — Holon-facing receipts / reconciliation audit lens.
//
// Owns: a deterministic, read-only projection of what a wisdom distribution
//       would look like end to end: accepted development → eligible facet →
//       routing decision → payload projection → provenance carried → withheld
//       exclusions → chimney receipt → reconciliation outcome.
// Knows: the wisdom module, the chimney, the distribution ledger, the external
//        source registry. Nothing else.
// Emits: nothing. There is no persisted receipt store, so this is explicitly a
//        DEMONSTRATION / AUDIT lens, not a record of real deliveries.
//
// INVARIANT: every recipient here is a Holon TEMPLATE and stays one. Delivery
// is not activation and grants no capability.

import { HOLON_SECTORS, type HolonTemplate } from "@/modules/holons/sectors";
import type { DeliveryReceipt, Recipient, WithheldFacet } from "../types";
import { accept, defer, rejectWithReason } from "./chimney";
import { reconcileDelivery } from "./distribution";
import {
  holonRecipient,
  planWisdomDistribution,
  sectorCapability,
  type EpistemicStanding,
  type SourceRef,
  type WisdomFacet,
  type WisdomForm,
  type WisdomPackage,
} from "./wisdom";
import { validateWisdomEligibility, type EligibilityRefusal } from "./wisdom-eligibility";
import { THREE_BUSINESS_CORPUS_REGISTRATION, type SourceRegistration } from "./source-registry";

export const AUDIT_DISCLAIMER =
  "Demonstration / audit lens. No receipt store is persisted. Delivery is not activation: every recipient below remains a template identity with unchanged authority.";

export type ReceiptOutcome =
  | "accepted"
  | "deferred"
  | "rejected"
  | "outstanding"
  | "not_applicable";

export interface AuditGrantedFacet {
  facet: string;
  form: WisdomForm;
  payload: string;
  standing: EpistemicStanding;
  sources: SourceRef[];
  uncertainties: string[];
  contradictions: string[];
  /** Why this recipient received it. */
  routingReason: string;
}

export interface AuditWithheldFacet extends WithheldFacet {
  /** Full sentence, not a code. */
  explanation: string;
}

export interface AuditRecipient {
  recipientId: string;
  name: string;
  sector: string;
  sectorTitle: string;
  /** Always "template". Restated per recipient so the seam is visible. */
  standing: "template";
  deliveryState: string;
  note: string;
  granted: AuditGrantedFacet[];
  withheld: AuditWithheldFacet[];
  outcome: ReceiptOutcome;
  outcomeReason: string;
}

export interface AuditPackage {
  packageId: string;
  title: string;
  origin: string;
  acceptedAt: string;
  stage: WisdomPackage["stage"];
  eligible: boolean;
  refusals: EligibilityRefusal[];
  recipients: AuditRecipient[];
  notes: string[];
  standingAfterDelivery: "template" | null;
}

export interface ReceiptsAudit {
  disclaimer: string;
  packages: AuditPackage[];
  sourceRegistrations: SourceRegistration[];
}

const WITHHELD_EXPLANATION: Record<WithheldFacet["reason"], string> = {
  lacks_capability:
    "The recipient does not hold the relationship capability this facet requires, so it was not routed.",
  cannot_accept_gift_kind:
    "The recipient cannot accept this gift kind at all. Nothing was forced through.",
  unsafe_for_recipient:
    "The facet is on this recipient's explicit exclusion list — jurisdiction, safety or privacy.",
  recipient_quarantined: "The recipient is quarantined; nothing is delivered until it is cleared.",
};

function sectorTitle(id: string): string {
  return HOLON_SECTORS.find((s) => s.id === id)?.title ?? id;
}

/**
 * The four demonstration recipients, pinned by registry key. This file runs
 * in the browser, so it must not load the founding registry; a test holds
 * each entry equal to its registry record, so the two cannot drift apart.
 */
export const DEMONSTRATION_RECIPIENT_TEMPLATES: Readonly<Record<string, HolonTemplate>> = {
  plumber: { number: 33, identityKey: "plumber", displayName: "Plumber", sector: "building-services", maturityState: "template" },
  bookkeeper: { number: 77, identityKey: "bookkeeper", displayName: "Bookkeeper", sector: "trade-business-operations", maturityState: "template" },
  "roof-plumber-guttering-specialist": {
    number: 54,
    identityKey: "roof-plumber-guttering-specialist",
    displayName: "Roof Plumber / Guttering Specialist",
    sector: "building-services",
    maturityState: "template",
  },
  "painter-and-decorator": {
    number: 23,
    identityKey: "painter-and-decorator",
    displayName: "Painter and Decorator",
    sector: "construction-delivery",
    maturityState: "template",
  },
};

function templateOf(key: string): HolonTemplate {
  const template = DEMONSTRATION_RECIPIENT_TEMPLATES[key];
  if (!template) throw new Error(`Unknown Holon template "${key}"`);
  return template;
}

// ---------------------------------------------------------------------------
// The demonstration package — deterministic, no clock, no randomness.
// ---------------------------------------------------------------------------

const WET_AREA_FACETS: WisdomFacet[] = [
  {
    facet: "wet-area-callback-window",
    form: "projection",
    requiresCapability: sectorCapability("building-services"),
    body: "Callbacks cluster within 14 days of wet-area completion; a scheduled 10-day check absorbs most of them.",
    standing: "inference",
    sources: [
      { id: "obs-wet-1", kind: "observation", observedAt: "2026-08-01T00:00:00.000Z", note: "field log" },
      { id: "obs-wet-2", kind: "observation", observedAt: "2026-08-05T00:00:00.000Z" },
    ],
    uncertainties: ["Sample covers one climate zone.", "Fit-off quality is not separated from product failure."],
    contradictions: ["A second dataset shows no clustering in detached new builds."],
    organ: "operations",
    speed: "operational",
    continuityDimensions: ["provenance"],
  },
  {
    facet: "callback-cost-questions",
    form: "question_set",
    requiresCapability: sectorCapability("trade-business-operations"),
    body: "Which callbacks were re-invoiced, which were absorbed, and where is that decision recorded?",
    standing: "unresolved",
    sources: [{ id: "obs-ledger-1", kind: "observation", observedAt: "2026-08-02T00:00:00.000Z" }],
    uncertainties: ["Absorption is not consistently recorded against the original job."],
    contradictions: [],
    organ: "finance",
    speed: "slow",
  },
  {
    facet: "customer-notice-summary",
    form: "summary",
    requiresCapability: sectorCapability("trade-business-operations"),
    body: "Customers told about the 10-day check at handover raise fewer complaint-framed callbacks.",
    standing: "testimony",
    sources: [{ id: "obs-msg-1", kind: "message-thread", observedAt: "2026-08-03T00:00:00.000Z" }],
    uncertainties: ["Self-reported by office staff; not measured against message volume."],
    contradictions: [],
    organ: "communication",
    speed: "operational",
  },
];

const ACCEPTED_PACKAGE: WisdomPackage = {
  id: "wp-wet-area-callbacks",
  title: "Wet-area callback pattern",
  origin: "Accepted after cross-domain review of field observations and the ledger.",
  acceptedAt: "2026-08-20T00:00:00.000Z",
  stage: "accepted",
  acceptance: {
    decidedBy: "Jarrod Cobb",
    decidedAt: "2026-08-20T00:00:00.000Z",
    basis: "Human ratifying decision actor, cross-domain review of field observations.",
    provenanceRef: "src/modules/saint-nick/lib/receipts-audit.ts#ACCEPTED_PACKAGE",
  },
  facets: WET_AREA_FACETS,
};

/** A package that must be refused: accepted label, no provenance behind it. */
const REFUSED_PACKAGE: WisdomPackage = {
  id: "wp-unsourced-claim",
  title: "Unsourced seasonal demand claim",
  origin: "Marked accepted in error; no provenance was attached.",
  acceptedAt: "2026-08-22T00:00:00.000Z",
  stage: "accepted",
  facets: [
    {
      facet: "seasonal-demand-claim",
      form: "summary",
      requiresCapability: sectorCapability("building-services"),
      body: "Winter demand is said to double.",
      standing: "fact",
      sources: [],
      uncertainties: [],
      contradictions: ["The invoice ledger shows a 20% winter lift, not 100%."],
    },
    {
      facet: "unmounted-fixture-claim",
      form: "summary",
      requiresCapability: sectorCapability("trade-business-operations"),
      body: "Derived from the recovered three-business fixture books.",
      standing: "testimony",
      sources: [
        { id: "TBP-90D-2026-05-01", kind: "fixture-book", observedAt: "2026-08-29T00:00:00.000Z" },
      ],
      uncertainties: ["Payload rows are not mounted in this repository."],
      contradictions: [],
    },
  ],
};

const RECIPIENT_KEYS = [
  "plumber",
  "bookkeeper",
  "roof-plumber-guttering-specialist",
  "painter-and-decorator",
] as const;

function demonstrationRecipients(): Recipient[] {
  return [
    holonRecipient(templateOf("plumber")),
    holonRecipient(templateOf("bookkeeper")),
    // Same sector as the plumber, but asleep: the gift is held for later opening.
    holonRecipient(templateOf("roof-plumber-guttering-specialist"), { state: "sleeping" }),
    // A different sector entirely: nothing applies, and that is stated as such.
    holonRecipient(templateOf("painter-and-decorator")),
  ];
}

const DEMONSTRATION_RECEIPTS: DeliveryReceipt[] = [
  accept("plumber", "2026-08-21T09:00:00.000Z"),
  rejectWithReason(
    "bookkeeper",
    "2026-08-21T10:30:00.000Z",
    "The cost questions need a human reviewer before they enter the ledger vocabulary.",
  ),
  defer(
    "roof-plumber-guttering-specialist",
    "2026-08-21T11:15:00.000Z",
    "Identity is asleep pending jurisdiction mapping; the gift is kept for deferred opening.",
  ),
];

function outcomeFor(
  recipientId: string,
  deliveryState: string,
  receipts: DeliveryReceipt[],
): { outcome: ReceiptOutcome; reason: string } {
  if (deliveryState === "not_applicable") {
    return {
      outcome: "not_applicable",
      reason: "Nothing in this development concerns this identity. It owes no receipt.",
    };
  }
  const receipt = receipts.find((r) => r.recipientId === recipientId);
  if (!receipt) {
    return { outcome: "outstanding", reason: "No receipt has been supplied yet. Delivery is unproven." };
  }
  if (receipt.outcome === "accepted") {
    return { outcome: "accepted", reason: receipt.note ?? "Opened and applied locally." };
  }
  if (receipt.outcome === "declined") {
    return { outcome: "rejected", reason: receipt.note ?? "Local authority declined without a stated reason." };
  }
  return { outcome: "deferred", reason: receipt.note ?? "Opening deferred without a stated reason." };
}

function buildPackage(pkg: WisdomPackage, receipts: DeliveryReceipt[]): AuditPackage {
  const verdict = validateWisdomEligibility(pkg);
  const recipients = demonstrationRecipients();
  const { plan } = planWisdomDistribution(pkg, recipients);

  if (!plan) {
    return {
      packageId: pkg.id,
      title: pkg.title,
      origin: pkg.origin,
      acceptedAt: pkg.acceptedAt,
      stage: pkg.stage,
      eligible: false,
      refusals: verdict.refusals,
      recipients: [],
      notes: [
        "Refused before routing. No manifest was produced and no recipient was contacted.",
      ],
      standingAfterDelivery: null,
    };
  }

  const byKey = new Map(RECIPIENT_KEYS.map((k) => [k as string, templateOf(k)]));
  const auditRecipients: AuditRecipient[] = plan.manifest.gifts.map((gift) => {
    const template = byKey.get(gift.recipientId);
    const { outcome, reason } = outcomeFor(gift.recipientId, gift.state, receipts);
    return {
      recipientId: gift.recipientId,
      name: gift.recipientName,
      sector: template?.sector ?? "unknown",
      sectorTitle: template ? sectorTitle(template.sector) : "unknown",
      standing: "template",
      deliveryState: gift.state,
      note: gift.note,
      granted: gift.granted.map((consequence) => {
        const provenance = plan.provenanceIndex[consequence.facet]!;
        return {
          facet: consequence.facet,
          form: provenance.form,
          payload: consequence.payload,
          standing: provenance.standing,
          sources: provenance.sources,
          uncertainties: provenance.uncertainties,
          contradictions: provenance.contradictions,
          routingReason: `Routed because this identity holds "${consequence.requiresCapability}" and accepts notification gifts.`,
        };
      }),
      withheld: gift.withheld.map((w) => ({ ...w, explanation: WITHHELD_EXPLANATION[w.reason] })),
      outcome,
      outcomeReason: reason,
    };
  });

  return {
    packageId: pkg.id,
    title: pkg.title,
    origin: pkg.origin,
    acceptedAt: pkg.acceptedAt,
    stage: pkg.stage,
    eligible: true,
    refusals: [],
    recipients: auditRecipients,
    notes: plan.notes,
    standingAfterDelivery: "template",
  };
}

/** Reconciliation ledger for the demonstration distribution. */
export function demonstrationLedger() {
  const { plan } = planWisdomDistribution(ACCEPTED_PACKAGE, demonstrationRecipients());
  if (!plan) throw new Error("demonstration package must be eligible");
  return reconcileDelivery(plan.manifest, DEMONSTRATION_RECEIPTS);
}

/**
 * The read-only audit. Deterministic: the same input every time, no clock, no
 * storage, no network.
 */
export function buildReceiptsAudit(): ReceiptsAudit {
  return {
    disclaimer: AUDIT_DISCLAIMER,
    packages: [
      buildPackage(ACCEPTED_PACKAGE, DEMONSTRATION_RECEIPTS),
      buildPackage(REFUSED_PACKAGE, []),
    ],
    sourceRegistrations: [THREE_BUSINESS_CORPUS_REGISTRATION],
  };
}

export const DEMONSTRATION_PACKAGES = {
  accepted: ACCEPTED_PACKAGE,
  refused: REFUSED_PACKAGE,
} as const;
