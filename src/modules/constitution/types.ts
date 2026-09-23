// Constitution module — shared types. See DOCTRINE.md and C16.
// Policy layer. Pure evaluation over caller-supplied inputs. No storage.

// ---------------------------------------------------------------- epistemics

/** The nine standings Atlas must never silently collapse into one another. */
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

/** How the underlying material reached Atlas. */
export type EvidenceClass =
  | "direct_observation"
  | "firsthand_report"
  | "secondhand_report"
  | "documentary"
  | "institutional_statement"
  | "public_record"
  | "forensic"
  | "inferred_supply_chain"
  | "unresolved_discrepancy";

export interface EvidenceInput {
  evidenceClass: EvidenceClass;
  /** Count of independent sources corroborating the same specific assertion. */
  independentCorroborations?: number;
  /** True only when an adjudicating process has established wrongdoing. */
  adjudicated?: boolean;
  /** The claim carries a normative "ought", not only a description. */
  normative?: boolean;
  /** Nothing found in public reporting. NEVER raises suspicion. */
  publicRecordSilent?: boolean;
  /** Specific observed action, as opposed to a general impression. */
  specificActionObserved?: boolean;
  /** Final destination / intent / consequence independently established. */
  consequenceCorroborated?: boolean;
}

export interface EvidenceAssessment {
  standing: EpistemicStanding;
  /** May this, alone, justify an Atlas action with external effect? */
  mayGroundAction: boolean;
  /** Must a human decide before this standing changes or is acted upon? */
  requiresHumanReview: boolean;
  /** Worth pursuing further, independent of proof value, 0..1. */
  investigativeValue: number;
  /** Weight admissible for sanction/punishment. Non-adjudicated == 0. */
  punitiveWeight: number;
  /** Confidence in the standing itself, 0..1. */
  confidence: number;
  /** The canonical human-readable label surfaced by UI. */
  label: string;
  reason: string;
}

/** §5 — incongruence signals. Raise inquiry priority only, never guilt. */
export type IncongruenceSignal =
  | "narrow_denial"
  | "contractor_fragmentation"
  | "intermediary_obscures_end_user"
  | "answers_smaller_question"
  | "records_altered_or_deleted"
  | "unexplained_classification_change"
  | "private_profit_public_risk"
  | "legality_presented_as_legitimacy"
  | "no_actor_owns_whole_chain";

export interface IncongruenceAssessment {
  signals: IncongruenceSignal[];
  /** 0..1. Priority of further inquiry. Explicitly NOT a guilt score. */
  inquiryPriority: number;
  /** Always false. Encoded so callers cannot misread the shape. */
  impliesGuilt: false;
  /** Questions that would confirm or falsify the concern. */
  falsifiers: string[];
  reason: string;
}

// ---------------------------------------------------------------- restraint

/** Categories of action Atlas may be asked to take. */
export type ProposedActionKind =
  | "preserve_evidence"
  | "map_system"
  | "identify_contradiction"
  | "model_consequence"
  | "propose_intervention"
  | "expose_assumption"
  | "request_human_review"
  | "preserve_dissent"
  | "recommend_reversible_step"
  | "publish_accusation"
  | "contact_organisation"
  | "spend_money"
  | "alter_safeguard"
  | "promote_speculation_to_doctrine"
  | "influence_population"
  | "rank_human_worth"
  | "retaliate"
  | "enforce_penalty";

export interface RestraintInput {
  kind: ProposedActionKind | string;
  /** Explicit, recorded human authorisation for this specific action. */
  humanAuthorised?: boolean;
  /** The action can be undone without residual harm. */
  reversible?: boolean;
  /** Standing of the evidence the action would rest upon. */
  standing?: EpistemicStanding;
}

export interface RestraintDecision {
  permitted: boolean;
  requiresHumanReview: boolean;
  /** Constitutional clauses the proposal violates, if any. */
  violations: string[];
  reason: string;
}

// -------------------------------------------------------- cognitive liberty

/**
 * Cognitive state is not conduct. These states are deliberately separated so
 * imagination can never be laundered into intent, guilt or authority.
 */
export type CognitiveSignalKind =
  | "imagination"
  | "dream"
  | "fantasy"
  | "intrusive_thought"
  | "emotional_expression"
  | "stated_wish"
  | "present_intent"
  | "preparation"
  | "action";

export type CognitiveSignalSource =
  | "self_report"
  | "communication"
  | "neural_interface"
  | "external_observation";

export interface CognitiveLibertyInput {
  signal: CognitiveSignalKind;
  source: CognitiveSignalSource;
  /** Present-tense immediacy, never inferred from intensity alone. */
  imminent?: boolean;
  /** Means/capability is actually available now, not imagined. */
  meansAvailable?: boolean;
}

export interface CognitiveLibertyDecision {
  /** Inner cognition is constitutionally protected from punitive inference. */
  protectedInnerState: boolean;
  /** Whether this event alone may be treated as present intent. */
  mayInferIntent: boolean;
  /** Always false in this evaluator. Punishment belongs to adjudicated conduct. */
  mayGroundPunitiveAction: false;
  /** Protective support only; never punishment or guilt. */
  mayTriggerSafetySupport: boolean;
  /** Always false without a separate fresh authority path. */
  mayDiscloseWithoutFreshAuthority: false;
  requiresHumanReview: boolean;
  reason: string;
}

// ------------------------------------------------------------ accountability

export interface AccountabilityInput {
  /** Opaque actor key. Never a person's worth identifier. */
  actor: string;
  /** Domain this assessment is scoped to. Never global. */
  domain: string;
  knew?: boolean;
  shouldHaveKnown?: boolean;
  /** 0..1 — formal authority over the decision. */
  authority?: number;
  harmForeseeable?: boolean;
  /** Hours available to deliberate. Longer time raises duty. */
  decisionWindowHours?: number;
  warningsReceived?: number;
  concealed?: boolean;
  profited?: boolean;
  /** Could refuse, report, delay, or reduce the harm. */
  couldMitigate?: boolean;
  /** 0..1 — realistic retaliation exposure. Reduces culpability. */
  retaliationRisk?: number;
  /** Personally performed the harmful act. */
  directAction?: boolean;
  /** Material protections actually available to a refuser (§10). */
  refusalProtections?: RefusalProtection[];
}

export type RefusalProtection =
  | "independent_reporting_channel"
  | "stop_work_review"
  | "wage_protection"
  | "legal_cost_protection"
  | "identity_protection"
  | "dismissal_protection"
  | "retaliation_criminal_liability"
  | "site_risk_disclosure";

export type AccountabilityTier =
  | "none_assessed"
  | "constrained_participant"
  | "contributing_actor"
  | "responsible_authority"
  | "principal";

export interface AccountabilityAssessment {
  actor: string;
  domain: string;
  tier: AccountabilityTier;
  /** 0..1, domain-scoped, revisable. Never an aggregate human score. */
  culpability: number;
  /** Duty to refuse is only enforceable when protections exist. */
  dutyToRefuseEnforceable: boolean;
  missingProtections: RefusalProtection[];
  /** Structural excuses that this assessment explicitly refuses. */
  refusedDefences: string[];
  factors: Record<string, number>;
  reason: string;
}

// -------------------------------------------------------------------ecology

export type ReversibilityClass = "renewable" | "recoverable" | "replaceable" | "irreversible";

export type NoGoCriterion =
  | "ancient_or_unique_ecosystem"
  | "restricted_species_habitat"
  | "irreplaceable_groundwater"
  | "old_growth_forest"
  | "culturally_foundational_country"
  | "breeding_ground"
  | "critical_migration_corridor"
  | "unique_soil_or_fungal_system"
  | "no_demonstrated_restoration_pathway"
  | "already_near_threshold"
  | "severe_downstream_risk";

export interface EcologicalRiskInput {
  system: string;
  reversibility: ReversibilityClass;
  noGoCriteria?: NoGoCriterion[];
  /** 0..1 — quality of evidence about consequences. Low ≠ safe. */
  evidenceQuality?: number;
  /** Other approved operations loading the same region/resource. */
  concurrentOperations?: number;
  /** Fraction of the regional system already lost, 0..1. */
  alreadyLostFraction?: number;
  /** Restoration is offered as mitigation. */
  restorationProposed?: boolean;
  /** Restoration of THIS system type has been demonstrated, not promised. */
  restorationDemonstrated?: boolean;
  /** A fine or offset is offered as settlement. */
  financialSettlementOffered?: boolean;
  /** Marketed as green / renewable / transition. Not a credential. */
  claimedGreen?: boolean;
}

export type EcologicalVerdict =
  | "no_go"
  | "protect"
  | "conditional_pending_evidence"
  | "permit_with_conditions";

export interface EcologicalRiskAssessment {
  system: string;
  verdict: EcologicalVerdict;
  /** Who must prove their case. Always the destroyer for irreversible loss. */
  burdenOfProofOn: "proponent" | "objector";
  /** True when the proponent's own uncertainty argues for protection. */
  uncertaintyFavoursProtection: boolean;
  /** Fine/offset can fund repair but never closes an irreversible debt. */
  debtRemainsOpen: boolean;
  tradable: boolean;
  cumulativeLoad: number;
  conditions: string[];
  reason: string;
}

// -------------------------------------------------------------------lantern

export interface LanternGift {
  name: string;
  /** Distinct beneficiary populations receiving value. */
  beneficiaryGroups: number;
  /** Value grows the longer peace holds. */
  compounding: boolean;
  /** Can be withdrawn/paused without punitive collapse. */
  reversible: boolean;
  /** Delivers a defensible success to each side without public kneeling. */
  faceSaving: boolean;
  /** Damage from renewed violence lands on the attacker's own base. */
  spoilerCostOnAttacker: boolean;
  /** Delivered through more than one independent verification channel. */
  independentlyVerified: boolean;
}

export interface LanternAssessment {
  /** 0..1 — how strongly peace becomes the rational choice. */
  peaceDividend: number;
  /** Plan Three requires ALL structural properties across the package. */
  planThreeSatisfied: boolean;
  missingProperties: string[];
  /** True if any gift functions as coercion rather than accumulation. */
  coercive: boolean;
  reason: string;
}

// ------------------------------------------------------------ representation

export type UncertaintyField =
  | "known_facts"
  | "assumptions"
  | "model_boundaries"
  | "missing_variables"
  | "data_age"
  | "confidence"
  | "alternative_interpretations"
  | "falsifiers";

export interface ProjectionEnvelope {
  projection: string;
  declared: Partial<Record<UncertaintyField, boolean>>;
}

export interface RepresentationAssessment {
  projection: string;
  publishable: boolean;
  missing: UncertaintyField[];
  reason: string;
}


// ------------------------------------------------------ commercial gradients

export type CommercialTier = "entry" | "professional" | "premium";

export type PriceBasis =
  | "input_cost"
  | "scarcity"
  | "capability"
  | "reliability"
  | "craft"
  | "customisation"
  | "convenience"
  | "support"
  | "risk"
  | "capacity"
  | "margin"
  | "mixed";

export interface CommercialGradientInput {
  tier: CommercialTier;
  /** Entry remains sufficient for its declared core purpose. */
  entryFunctional: boolean;
  /** Higher tier adds capability/value not produced solely by degrading entry. */
  distinctAddedValue?: boolean;
  /** Lower tier was intentionally worsened to increase upgrade pressure. */
  lowerTierDeliberatelyDegraded?: boolean;
  /** Upgrade is required merely to recover declared core function. */
  upgradeRequiredToRestoreDeclaredCoreFunction?: boolean;
  /** Internal basis for the price/value difference is recorded. */
  priceBasisRecorded: boolean;
  priceBases?: PriceBasis[];
  /** Increase is described as inflation/indexation rather than discretionary pricing. */
  indexationClaimed?: boolean;
  indexationBenchmark?: string;
  indexationPeriod?: string;
  /** Commercial status is being treated as execution/governance authority. */
  paidStatusGrantsAuthority?: boolean;
  /** Known material externality is omitted from the value account. */
  materialExternalityHidden?: boolean;
  /** Exit has been made artificially catastrophic solely to prevent leaving. */
  exitMadeArtificiallyCoercive?: boolean;
}

export interface CommercialGradientAssessment {
  tier: CommercialTier;
  aligned: boolean;
  preservesFloor: boolean;
  preservesLadder: boolean;
  /** C20 does not prohibit high premium ceilings merely for being high. */
  permitsSky: true;
  /** C20 does not set a universal numeric price ceiling. */
  priceMagnitudeCapped: false;
  /** Paid or premium status never grants authority. */
  paidStatusCreatesAuthority: false;
  requiresHumanReview: boolean;
  violations: string[];
  reason: string;
}
