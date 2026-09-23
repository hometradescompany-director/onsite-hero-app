// Epistemic Middleware — shared types (C18 candidate).
// Policy layer. Pure evaluation over caller-supplied inputs. No storage.
//
// This module sits between curiosity and belief: it governs how an
// observation becomes evidence, and only then how evidence may become
// doctrine. It never asserts that a proposition is true.

/** The twelve ordered stages. No stage may be skipped. */
export type PipelineStage =
  | "observation"
  | "capture"
  | "evidence_collection"
  | "cross_domain_comparison"
  | "contradiction_search"
  | "alternative_explanations"
  | "predictive_testing"
  | "confidence_estimation"
  | "research_registry"
  | "doctrine_review"
  | "implementation"
  | "continuous_audit";

/** Reasons a source is sometimes wrongly treated as evidence. */
export type NonEvidentialAppeal =
  | "age"
  | "novelty"
  | "popularity"
  | "ridicule"
  | "authority";

/** Domains compared as one long distributed experiment. */
export type ComparativeDomain =
  | "religion"
  | "philosophy"
  | "engineering"
  | "governance"
  | "biology"
  | "ecology"
  | "economics"
  | "psychology"
  | "anthropology"
  | "artificial_intelligence";

/** Interpretive registers preserved side by side, never collapsed early. */
export type InterpretiveRegister = "literal" | "metaphorical" | "structural" | "symbolic";

/** C18 metaphor-to-mechanism descent. These are interpretive layers, not truth levels. */
export type MetaphorDescentLayer = "surface" | "geometry" | "gravity" | "substrate" | "root";

/** Standing reached by decomposition. External ontology is never granted here. */
export type MechanismStanding =
  | "projection"
  | "interpretation"
  | "mechanism_candidate"
  | "observed_mechanism"
  | "reproducible_mechanism";

export interface MetaphorDescentInput {
  /** Symbolic, mythic, poetic or metaphorical expression as supplied. */
  expression: string;
  /** Relationships/topology encoded by the expression. */
  geometry?: string[];
  /** Forces, constraints, incentives or attractors acting on that geometry. */
  forces?: string[];
  /** Physical, cognitive, social, technical or other media carrying the process. */
  substrates?: string[];
  /** Smallest adequate candidate mechanism within the declared scope. */
  rootMechanism?: string;
  /** Observations supporting the candidate mechanism. These do not prove ontology. */
  observations?: number;
  /** Successful reproductions under declared conditions. */
  reproductions?: number;
  /** Whether the caller is also making a claim about observer-independent reality. */
  claimsExternalOntology?: boolean;
}

export interface MetaphorDescentAssessment {
  expression: string;
  reachedLayer: MetaphorDescentLayer;
  nextLayer: MetaphorDescentLayer | null;
  /** Later supplied layers that cannot count because an earlier layer is missing. */
  unearnedLayers: MetaphorDescentLayer[];
  standing: MechanismStanding;
  rootMechanism?: string;
  complete: boolean;
  /** Invariant: metaphor can guide inquiry but is not itself evidence. */
  metaphorIsEvidence: false;
  /** Invariant: mechanistic explanation does not require deleting the symbol. */
  symbolPreserved: true;
  /** Invariant: this evaluator never establishes observer-independent ontology. */
  externalOntologyEstablished: false;
  externalOntologyRequiresPipeline: true;
  reason: string;
}

export interface PropositionRecord {
  /** Stable key for the proposition under investigation. */
  id: string;
  /** What is being claimed, in one sentence. */
  claim: string;
  /** Stages the steward asserts are complete, in any order. */
  completedStages: PipelineStage[];
  /** Observations recorded as supporting the claim. */
  supportingObservations?: number;
  /** Observations recorded as contradicting the claim. */
  contradictingObservations?: number;
  /** Hidden assumptions surfaced and written down. */
  assumptionsSurfaced?: number;
  /** Independent traditions/domains that observed something similar. */
  independentDomains?: ComparativeDomain[];
  /** Alternative explanations recorded, not dismissed. */
  alternativeExplanations?: number;
  /** Predictions made ahead of the observation that tested them. */
  predictionsMade?: number;
  predictionsSucceeded?: number;
  predictionsFailed?: number;
  /** Written falsifiers: how this could be shown wrong. */
  falsifiers?: string[];
  /** Unknowns explicitly recorded rather than closed. */
  openUnknowns?: number;
  /** Interpretive registers preserved for symbolic material. */
  registersPreserved?: InterpretiveRegister[];
  /** Appeals offered in place of evidence. Never count toward promotion. */
  appealsOffered?: NonEvidentialAppeal[];
  /** Explicit, recorded human ratification of doctrine promotion. */
  humanRatified?: boolean;
  /** ISO timestamp of the most recent audit of this record. */
  lastReviewedAt?: string;
  /** Times this proposition was revised after contact with reality. */
  revisions?: number;
  /** Failure modes discovered in practice, not merely anticipated. */
  failureModesDiscovered?: number;
}

/**
 * Fruit Maturity Principle — how much reality has flowed through, independent
 * of how structurally complete the thing looks.
 */
export type MaturityBand = "green" | "forming" | "ripening" | "seasoned";

export interface MaturityAssessment {
  id: string;
  band: MaturityBand;
  /** Accumulated evidence weight the band was derived from. */
  evidenceWeight: number;
  observations: number;
  predictionsResolved: number;
  contradictionsFound: number;
  failureModesDiscovered: number;
  revisions: number;
  lastReviewedAt: string | null;
  /** Always true. Architecture is the vessel; evidence is the juice. */
  structuralCompletionIsNotMaturity: true;
  reason: string;
}


export interface StageGate {
  stage: PipelineStage;
  satisfied: boolean;
  /** Why the stage is not satisfied yet, or how it was met. */
  reason: string;
}

export interface PipelineAssessment {
  id: string;
  claim: string;
  /** Furthest stage reached without skipping any prior stage. */
  reachedStage: PipelineStage;
  /** The next stage that must be completed. Null once fully audited. */
  nextStage: PipelineStage | null;
  gates: StageGate[];
  /** Stages the caller claimed but which are not evidentially supported. */
  unearnedClaims: PipelineStage[];
  /** Doctrine is earned: never true without every prior stage + ratification. */
  mayEnterDoctrine: boolean;
  /** Appeals that were offered and explicitly discounted. */
  discountedAppeals: NonEvidentialAppeal[];
  /** 0..1. Never certainty; drops when unknowns or contradictions stand. */
  confidence: number;
  reason: string;
}

/** Research economics — most ideas should never become doctrine. */
export type TriageDisposition =
  | "capture_only"
  | "five_minute_pressure_test"
  | "research_brief"
  | "dormant_registry"
  | "doctrine_review";

export interface TriageAssessment {
  id: string;
  disposition: TriageDisposition;
  /** Cheap to preserve, expensive to ratify. */
  preservationCost: "trivial" | "low" | "moderate";
  reviewAfterDays: number;
  reason: string;
}

/** Scoreboard — every enduring framework, including Atlas, is listed. */
export interface ScoreboardEntry {
  framework: string;
  supportingObservations: number;
  successfulPredictions: number;
  failedPredictions: number;
  contradictions: number;
  unknowns: number;
  lastReviewedAt?: string;
}

export interface ScoreboardRow extends ScoreboardEntry {
  /** 0..1, revisable, never final. */
  confidence: number;
  /** Always false — no framework is ever retired from the board. */
  eliminated: false;
  /** True when nothing has been reviewed within the audit window. */
  auditOverdue: boolean;
}

/** Museum principle — continuity precedes use. */
export type ArtifactAction = "preserve" | "investigate" | "restore" | "use" | "consume";

export interface ArtifactStewardshipInput {
  artifact: string;
  /** Role the object already holds within continuity, if known. */
  existingRole?: string;
  /** Continuity would be destroyed or degraded by the proposed action. */
  continuityIrreversible?: boolean;
  /** Comparable examples remaining in existence. */
  remainingExamples?: number;
  proposedAction: ArtifactAction;
}

export interface ArtifactStewardshipAssessment {
  artifact: string;
  /** The question that must be answered before any action question. */
  continuityQuestionAnswered: boolean;
  permitted: boolean;
  recommendedAction: ArtifactAction;
  /** Use is not automatically stewardship. */
  useIsNotStewardship: true;
  reason: string;
}

/** Composite verdict returned by the scoring API. */
export type DoctrineVerdict = "held" | "research" | "eligible_for_review";

export interface DoctrineCandidateScore {
  id: string;
  claim: string;
  verdict: DoctrineVerdict;
  pipeline: PipelineAssessment;
  triage: TriageAssessment;
  maturity: MaturityAssessment;
  /** Mirrors pipeline.confidence. Never certainty. */
  confidence: number;
  /** Appeals offered in place of evidence, discounted. */
  discountedAppeals: NonEvidentialAppeal[];
  reason: string;
}
