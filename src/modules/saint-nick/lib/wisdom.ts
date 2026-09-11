// Saint Nick Protocol — wisdom distribution adapter. Pure functions only.
//
// Routes an ACCEPTED development/knowledge package to Holon TEMPLATE
// identities as recipient-appropriate knowledge gifts. This is knowledge
// routing and interpretive specialisation — not training, not belief mutation,
// not promotion.
//
// Owns: the translation of a wisdom package into Saint Nick consequences, and
//       the (capability-free) recipient projection of a Holon template.
// Knows: the Holons taxonomy/stage vocabulary, read-only.
// Emits: nothing. No storage, no events, no delivery.
// Relationships: projection over Event + Capability + Relationship +
//                Provenance. No new primitive.
//
// INVARIANT: a Holon template receiving a gift stays a template. Delivery
// grants no capability, no advisory standing, no persona and no agency.

import type { HolonSectorId, HolonTemplate } from "@/modules/holons/taxonomy";
import type { HolonStage } from "@/modules/holons/stages";
import type {
  AcceptanceDecision,
  Consequence,
  Development,
  DistributionManifest,
  Gift,
  GiftKind,
  Recipient,
  SystemSpeed,
} from "../types";
import { planDistribution } from "./distribution";
import { validateWisdomEligibility, type EligibilityRefusal } from "./wisdom-eligibility";


/** Nine epistemic standings (C16). Suspicion never silently becomes doctrine. */
export type EpistemicStanding =
  | "fact"
  | "testimony"
  | "inference"
  | "suspicion"
  | "hypothesis"
  | "model"
  | "moral_judgement"
  | "verified_wrongdoing"
  | "unresolved";

/** Where a facet came from. Provenance travels with every projection. */
export interface SourceRef {
  id: string;
  kind: string;
  observedAt: string;
  note?: string;
}

/** The four warranted shapes a knowledge gift may take. No identical payloads. */
export type WisdomForm = "projection" | "summary" | "question_set" | "source_bundle";

export interface WisdomFacet {
  /** Stable id for this facet of the package. */
  facet: string;
  /** Role-appropriate shape this facet is delivered in. */
  form: WisdomForm;
  /** Relationship gate: which capability a recipient must already hold. */
  requiresCapability: string;
  /** Sectors this facet is relevant to. Empty = relevant to all recipients. */
  sectors?: HolonSectorId[];
  /** The role-appropriate body of the gift. */
  body: string;
  standing: EpistemicStanding;
  sources: SourceRef[];
  /** What is not known. Never dropped in projection. */
  uncertainties: string[];
  /** Known conflicts with other records. Never dropped in projection. */
  contradictions: string[];
  organ?: string;
  speed?: SystemSpeed;
  continuityDimensions?: string[];
}

/**
 * An explicit declaration of the acceptance decision itself, kept apart from
 * the package's own `stage` field so the two can be cross-checked. A missing,
 * contradictory or provenance-lost declaration fails closed.
 */
export interface EligibilityDeclaration {
  /** What the acceptance authority says the stage is. */
  declaredStage: string;
  declaredBy: string;
  declaredAt: string;
  /** Provenance of the acceptance decision. An empty list is lost provenance. */
  acceptanceProvenance?: SourceRef[];
}

export interface WisdomPackage {
  id: string;
  title: string;
  origin: string;
  acceptedAt: string;
  /** Only "accepted" may board the sleigh. Candidates stay in incubation. */
  stage: Development["stage"];
  /** Optional cross-check of the acceptance decision. Never widens eligibility. */
  eligibility?: EligibilityDeclaration;
  facets: WisdomFacet[];
  /** Required when stage is "accepted"; carried into the Development. */
  acceptance?: AcceptanceDecision;
}


/**
 * Knowledge gifts are always the least intrusive kind. A wisdom distribution
 * can never carry `schema`, `decision_rule` or `capability`.
 */
export const WISDOM_GIFT_KIND: GiftKind = "notification";

/** Capability every Holon template holds: it may be told things. */
export const CAPABILITY_RECEIVE_KNOWLEDGE = "receive:knowledge";

/** Sector relationship capability, derived — never stored on the template. */
export function sectorCapability(sector: HolonSectorId): string {
  return `sector:${sector}`;
}

export interface HolonRecipientOptions {
  /** Facets this identity must never receive (jurisdiction, safety, privacy). */
  unsafeFacets?: string[];
  /** Non-awake states, e.g. an identity held pending jurisdiction mapping. */
  state?: Recipient["state"];
  /** Extra relationship capabilities, e.g. "role:scheduler". Never authority. */
  extraCapabilities?: string[];
}

const FORBIDDEN_CAPABILITY = /^(advise|act|converse|delegate|authority)[:.]/i;

/**
 * Project a Holon template as a Saint Nick recipient.
 *
 * Capabilities here are RELATIONSHIP facts (what this identity is about), never
 * authority. Any attempt to pass an advisory/agentic capability is refused.
 */
export function holonRecipient(
  template: HolonTemplate,
  options: HolonRecipientOptions = {},
): Recipient {
  for (const capability of options.extraCapabilities ?? []) {
    if (FORBIDDEN_CAPABILITY.test(capability)) {
      throw new Error(
        `Refused: "${capability}" would grant authority through delivery. Holon templates receive knowledge, never capability.`,
      );
    }
  }

  return {
    id: template.identityKey,
    name: template.displayName,
    kind: "holon_template",
    state: options.state ?? "awake",
    capabilities: [
      CAPABILITY_RECEIVE_KNOWLEDGE,
      sectorCapability(template.sector),
      ...(options.extraCapabilities ?? []),
    ],
    // Templates accept notifications only. Nothing structural, nothing granting.
    accepts: [WISDOM_GIFT_KIND],
    ...(options.unsafeFacets ? { unsafeFacets: options.unsafeFacets } : {}),
  };
}

/** Render a facet body with its provenance attached, so projection cannot strip it. */
export function renderWithProvenance(facet: WisdomFacet): string {
  const sources = facet.sources.map((s) => `${s.kind}:${s.id}@${s.observedAt}`).join("; ") || "none recorded";
  const uncertainties = facet.uncertainties.length ? facet.uncertainties.join("; ") : "none declared";
  const contradictions = facet.contradictions.length ? facet.contradictions.join("; ") : "none recorded";
  return [
    `[${facet.form}] ${facet.body}`,
    `standing: ${facet.standing}`,
    `sources: ${sources}`,
    `uncertainties: ${uncertainties}`,
    `contradictions: ${contradictions}`,
  ].join(" | ");
}

/** Translate a wisdom package into an ordinary Saint Nick development. */
/**
 * Reuse an existing eligibility declaration as the acceptance decision rather
 * than asking authors to state the same fact twice. A declaration only counts
 * when it declares acceptance AND carries provenance.
 */
export function acceptanceFromDeclaration(
  decl: EligibilityDeclaration | undefined,
): AcceptanceDecision | null {
  if (!decl || decl.declaredStage !== "accepted") return null;
  const provenance = decl.acceptanceProvenance ?? [];
  if (provenance.length === 0) return null;
  return {
    decidedBy: decl.declaredBy,
    decidedAt: decl.declaredAt,
    basis: "Eligibility declaration by the acceptance authority.",
    provenanceRef: provenance.map((s) => s.id).join(", "),
  };
}

export function toDevelopment(pkg: WisdomPackage): Development {
  const consequences: Consequence[] = pkg.facets.map((facet) => ({
    facet: facet.facet,
    giftKind: WISDOM_GIFT_KIND,
    requiresCapability: facet.requiresCapability,
    payload: renderWithProvenance(facet),
    ...(facet.organ ? { organ: facet.organ } : {}),
    ...(facet.speed ? { speed: facet.speed } : {}),
    ...(facet.continuityDimensions ? { continuityDimensions: facet.continuityDimensions } : {}),
  }));
  return {
    id: pkg.id,
    title: pkg.title,
    origin: pkg.origin,
    acceptedAt: pkg.acceptedAt,
    stage: pkg.stage,
    consequences,
    ...((pkg.acceptance ?? acceptanceFromDeclaration(pkg.eligibility))
      ? { acceptance: (pkg.acceptance ?? acceptanceFromDeclaration(pkg.eligibility))! }
      : {}),
  };
}

/** Provenance index: the record that survives every projection. */
export type ProvenanceIndex = Record<
  string,
  {
    standing: EpistemicStanding;
    form: WisdomForm;
    sources: SourceRef[];
    uncertainties: string[];
    contradictions: string[];
  }
>;

export interface WisdomDistributionPlan {
  packageId: string;
  manifest: DistributionManifest;
  provenanceIndex: ProvenanceIndex;
  /** Restated on every plan so no caller can infer promotion from delivery. */
  standingAfterDelivery: HolonStage;
  notes: string[];
}

/**
 * Plan a recipient-directed wisdom distribution.
 *
 * Eligibility is validated first (`validateWisdomEligibility`): stage,
 * provenance presence, source mount state, irreconcilable refs and
 * contradictions beyond the declared standing. Any refusal means no manifest at
 * all, and every refusal is returned so it can be inspected.
 */
export function planWisdomDistribution(
  pkg: WisdomPackage,
  recipients: Recipient[],
): {
  plan: WisdomDistributionPlan | null;
  refusal: string | null;
  refusals: EligibilityRefusal[];
} {
  const verdict = validateWisdomEligibility(pkg);
  if (!verdict.eligible) {
    return { plan: null, refusal: verdict.summary, refusals: verdict.refusals };
  }

  const manifest = planDistribution(toDevelopment(pkg), recipients);

  const provenanceIndex: ProvenanceIndex = {};
  for (const facet of pkg.facets) {
    provenanceIndex[facet.facet] = {
      standing: facet.standing,
      form: facet.form,
      sources: facet.sources,
      uncertainties: facet.uncertainties,
      contradictions: facet.contradictions,
    };
  }

  return {
    refusal: null,
    refusals: [],
    plan: {
      packageId: pkg.id,
      manifest,
      provenanceIndex,
      standingAfterDelivery: "template",
      notes: [
        "Delivery is not activation. Each recipient inspects, validates, then accepts, defers or rejects with a reason through the chimney.",
        "Receiving a gift does not make a template evidence-bearing, advisory or agentic.",
        "Every withheld facet is named with a reason in the manifest; silence is not an outcome.",
      ],
    },
  };
}


/**
 * Authority seam assertion. Given the gifts actually planned, confirm nothing
 * intrusive was routed to a Holon template. Returns violations, never throws
 * silently.
 */
export function assertNoAuthorityGranted(gifts: Gift[]): string[] {
  const violations: string[] = [];
  for (const gift of gifts) {
    for (const granted of gift.granted) {
      if (granted.giftKind !== WISDOM_GIFT_KIND) {
        violations.push(`${gift.recipientId}:${granted.facet} carries gift kind "${granted.giftKind}".`);
      }
      if (FORBIDDEN_CAPABILITY.test(granted.requiresCapability)) {
        violations.push(`${gift.recipientId}:${granted.facet} requires authority capability "${granted.requiresCapability}".`);
      }
    }
  }
  return violations;
}

/** Standing after any receipt, for any template. Constant by construction. */
export function standingAfterDelivery(_template: HolonTemplate): HolonStage {
  return "template";
}
