// Saint Nick Protocol — inaugural giving run, Christmas Eve 2026.
//
// Owns: one sealed PROPOSAL for one accepted development. Data only.
// Knows: the existing Saint Nick types and sealing functions. Nothing else.
// Emits: nothing. No transport, no store, no delivery.
// Relationships: onsite-hero-app#30 (initiation record), the message-envelope
//   integration record, and three named recipients.
//
// INVARIANT: `RUN_RECEIPTS` holds only receipts a recipient supplied. It is
// empty, so nothing here has been delivered, accepted or activated.

import type { DeliveryReceipt, Development, Recipient } from "../types";
import type { SealOptions } from "../lib/package";

export const RUN_INITIATION_REF =
  "https://github.com/hometradescompany-director/onsite-hero-app/issues/30";

/**
 * The doctrine this run relies on is still a candidate. The initiation record
 * asks for ratification to be resolved explicitly before live distribution, so
 * it is recorded as an open decision, never assumed.
 */
export const RUN_RATIFICATION = {
  doctrine: "src/modules/saint-nick/DOCTRINE.md",
  doctrineStatus: "candidate",
  ratified: false,
  decisionOwner: "Jarrod Cobb",
  blocksLiveDistribution: true,
} as const;

const OWNS_ENVELOPE_CONTRACT = "contract-owner:message-envelope/v1";
const NAMED_ENVELOPE_RECIPIENT = "named-recipient:message-envelope/v1";

export const MESSAGE_ENVELOPE_DEVELOPMENT: Development = {
  id: "dev.message-envelope-ledger",
  title: "Message envelope v1 adopted unchanged, with durable admission and separately attested receipts",
  origin:
    "Hero adopted the canonical Atlas message-envelope contract and bound it to the Gateway and the event spine (docs/architecture/message-envelope-integration-2026-12-23.md).",
  acceptedAt: "2026-12-23T00:00:00.000Z",
  stage: "accepted",
  acceptance: {
    decidedBy: "Jarrod Cobb",
    decidedAt: "2026-12-23T00:00:00.000Z",
    basis:
      "Owner instruction of 23 December 2026 to proceed with the integration plan; owner-reported sync to GitHub at 23ddd5c7; carried to production in a528089c under the owner's publish authorisation.",
    provenanceRef:
      "onsite-hero-app@23ddd5c74ab20b7d8a26bc193c90e7e31586c5ad; docs/architecture/message-envelope-integration-2026-12-23.md",
  },
  consequences: [
    {
      facet: "conformance-evidence",
      giftKind: "notification",
      requiresCapability: OWNS_ENVELOPE_CONTRACT,
      payload:
        "A second adopter took the five contract files byte-identical from atlas@846422f3 (blob ids recorded) and added no field, state or refusal reason; the contract's own tests and 11 synthetic ledger scenarios pass.",
      organ: "evidence",
      speed: "slow",
      continuityDimensions: ["provenance"],
    },
    {
      facet: "adopter-gap-report",
      giftKind: "notification",
      requiresCapability: OWNS_ENVELOPE_CONTRACT,
      payload:
        "What the contract leaves to its owner and what an adopter met in practice: receipt rows are not immutable, liveness coalescing is read-then-write, an (actor, id) pair is refused for good, and a disposable-PostgreSQL test shows one winner among twelve simultaneous writers on the spine's unique key.",
      organ: "stewardship",
      speed: "slow",
      continuityDimensions: ["auditability"],
    },
    {
      facet: "receiving-boundary-marker",
      giftKind: "migration_marker",
      requiresCapability: NAMED_ENVELOPE_RECIPIENT,
      payload:
        "A pull-only inbox (/api/public/v1/messages) and a receipt endpoint (/api/public/v1/message-receipts) exist in Hero. Both refuse until an owner grants access; nothing is sent to the recipient.",
      organ: "communications",
      speed: "operational",
      continuityDimensions: ["interpretation"],
    },
    {
      facet: "receipt-separation-rule",
      giftKind: "decision_rule",
      requiresCapability: NAMED_ENVELOPE_RECIPIENT,
      payload:
        "Accepted, delivered, observed and acted are attested and stored one by one; none is inferred from another.",
      organ: "communications",
      speed: "operational",
      continuityDimensions: ["auditability"],
    },
    {
      facet: "live-delivery-grants",
      giftKind: "capability",
      requiresCapability: "read:message",
      payload:
        "The grants needed for live delivery (read:message, observe:message_receipt, propose:message). These are the owner's to give through the Gateway, not a gift.",
      organ: "communications",
      speed: "realtime",
      continuityDimensions: ["permissions"],
    },
  ],
};

/**
 * Capabilities are relationship facts with stated evidence, not permissions
 * granted by this file.
 */
export const RUN_RECIPIENTS: Recipient[] = [
  {
    // Evidence: the five contract files originate here (atlas@846422f3).
    id: "upstream:hometradescompany-director/atlas",
    name: "Canonical Atlas repository",
    kind: "upstream repository",
    state: "awake",
    capabilities: [OWNS_ENVELOPE_CONTRACT],
    accepts: ["notification"],
  },
  {
    // Evidence: named first canonical recipient by the owner on 23 December
    // 2026; holds only propose:continuity as a Gateway client. Its receiving
    // side is unproven, so it opens later, on its own terms.
    id: "gateway-client:swarm-home-hub",
    name: "Swarm Home Hub",
    kind: "downstream system",
    state: "sleeping",
    capabilities: [NAMED_ENVELOPE_RECIPIENT, "propose:continuity"],
    accepts: ["notification", "migration_marker"],
  },
  {
    // No consent or relationship to this development is recorded, so it holds
    // no capability here and receives nothing.
    id: "child.home-flow",
    name: "Home Flow",
    kind: "downstream system",
    state: "awake",
    capabilities: [],
    accepts: ["notification"],
  },
];

export const RUN_SEAL_OPTIONS: SealOptions = {
  distributionId: "sn.2026.12.24",
  acceptanceAuthority: "Jarrod Cobb (owner)",
  doctrineBasis: [
    "Saint Nick Protocol — candidate, not ratified",
    "C19 Stewarded Contribution — contribute the learning, retain the livelihood",
  ],
  deliveryWindow: { opensAt: "2026-12-24T09:30:00.000Z", closesAt: "2027-01-06T23:59:59.000Z" },
  dependencyRequirements: [
    "Owner ratifies the Saint Nick doctrine, or records that this run proceeds under candidate standing (onsite-hero-app#30).",
    "Owner states which licence governs shared text: the repository carries both an Apache-2.0 LICENSE and a proprietary LICENSE.md.",
  ],
  activationConditions: [
    "Recipient has inspected the gift and reported its own decision.",
    "Any access grant is issued by the owner through the Gateway, outside this run.",
  ],
  verificationRules: [
    "A receipt counts only when the recipient supplies it (an issue reply, a merged or closed proposal, or a Gateway receipt).",
  ],
  rollbackPackage: [
    "Gifts are notes and a marker; nothing is installed. Withdraw by closing the proposal and recording the withdrawal here.",
  ],
};

/** Receipts supplied by recipients. None have been supplied. */
export const RUN_RECEIPTS: DeliveryReceipt[] = [];

/**
 * Third-party open-source contribution candidates. Typed absence: none of the
 * nine forks under the owner's account carries a change of its own on its main
 * branch (checked 24 December 2026), and no reproduced third-party defect is
 * recorded in this repository.
 */
export const THIRD_PARTY_UPSTREAM_CANDIDATES = {
  candidates: [] as string[],
  absence: "none-verified",
  checkedAt: "2026-12-24",
} as const;
