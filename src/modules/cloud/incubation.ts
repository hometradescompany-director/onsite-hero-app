// Atlas Cloud — bounded promotional-credit incubation planning.
//
// Pure planning only. Nothing in this file calls a provider, changes budgets,
// authorises spend or promotes research output. It translates the accepted
// Google Cloud incubation directive into a reproducible campaign envelope that
// must still pass the runtime budget/approval gates before any billable action.

export type IncubationStageKey =
  | "controls_provenance"
  | "recovery_deduplication"
  | "embeddings_indexing"
  | "adversarial_research"
  | "reproducibility_reruns"
  | "export_shutdown";

export interface IncubationStagePlan {
  key: IncubationStageKey;
  purpose: string;
  allocationAud: number;
  weight: number;
  durableOutput: string[];
}

export interface PromotionalCreditEnvelope {
  /** Exact verified promotional-credit balance available to this campaign. */
  availableCreditAud: number;
  /** Exact expiry timestamp from the billing account. */
  expiresAt: string;
  /** Cash fallback must be known before activation. */
  paymentFallbackVerified: boolean;
  /** Quotas/job ceilings plus an independent stop mechanism are configured. */
  cutoffVerified: boolean;
  /** Eligible/excluded services have been checked against the promotion. */
  serviceEligibilityVerified: boolean;
}

export interface IncubationCampaignPlan {
  status: "prepared_not_authorised";
  availableCreditAud: number;
  daysToExpiry: number;
  targetDailyBurnAud: number;
  stages: IncubationStagePlan[];
  requiredBeforeExecution: string[];
  completionConditions: string[];
}

export interface ResearchRunManifest {
  id: string;
  seedId: string;
  question: string;
  method: string;
  sources: string[];
  provider: string;
  modelOrTool: string;
  maximumCostAud: number;
  stopConditions: string[];
  expectedArtifacts: Array<
    "seed_record" | "run_manifest" | "evidence_ledger" | "challenge_report" | "promotion_packet"
  >;
  promotionAuthority: "human_review_only";
}

export interface EvidenceLedgerEntry {
  source: string;
  retrievedAt: string;
  publisher?: string;
  accessConstraint?: string;
  evidenceClass: "supporting" | "opposing" | "inconclusive";
  excerptOrSummary: string;
  method: string;
  modelOrTool: string;
  uncertainty: string[];
  outputHash?: string;
}

export interface ChallengeReport {
  runId: string;
  counterexamples: string[];
  failureModes: string[];
  abuseOrCaptureScenarios: string[];
  alternativeExplanations: string[];
  unresolvedUncertainty: string[];
}

export interface PromotionPacket {
  runId: string;
  recommendation: "promote" | "retain" | "revise" | "reject" | "unresolved";
  reasons: string[];
  evidenceRefs: string[];
  counterevidenceRefs: string[];
  requiresHumanReview: true;
}

const STAGES: Array<Omit<IncubationStagePlan, "allocationAud">> = [
  {
    key: "controls_provenance",
    purpose: "Verify billing controls, provenance capture and reproducible storage before compute spend.",
    weight: 0.05,
    durableOutput: ["verified credit envelope", "budget/cutoff receipt", "run provenance template"],
  },
  {
    key: "recovery_deduplication",
    purpose: "Recover, deduplicate and classify the complete seed/candidate corpus before asking models to reason over it.",
    weight: 0.15,
    durableOutput: ["canonical recovery inventory", "typed duplicate/absence report", "source manifest"],
  },
  {
    key: "embeddings_indexing",
    purpose: "Create portable retrieval indexes over repository, evidence and research artifacts.",
    weight: 0.20,
    durableOutput: ["embedding export", "content fingerprints", "retrieval evaluation set"],
  },
  {
    key: "adversarial_research",
    purpose: "Run the highest-value supporting and disconfirming research tasks against unresolved seeds and architecture claims.",
    weight: 0.30,
    durableOutput: ["evidence ledgers", "challenge reports", "candidate promotion packets"],
  },
  {
    key: "reproducibility_reruns",
    purpose: "Repeat consequential runs with changed prompts/models/samples and measure stability instead of trusting one answer.",
    weight: 0.20,
    durableOutput: ["rerun comparison", "variance report", "failure and contradiction corpus"],
  },
  {
    key: "export_shutdown",
    purpose: "Reserve credit/time for final export, hashing, cost reconciliation and temporary-resource shutdown.",
    weight: 0.10,
    durableOutput: ["portable export", "hash manifest", "cost reconciliation", "shutdown receipt"],
  },
];

function round(n: number, dp = 2): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

export function daysUntil(expiresAt: string, now = new Date()): number {
  const expiryMs = Date.parse(expiresAt);
  if (!Number.isFinite(expiryMs)) return 0;
  return Math.max(0, Math.ceil((expiryMs - now.getTime()) / 86_400_000));
}

/**
 * Prepare a deliberate credit campaign. The result is never execution
 * authority. It simply makes the desired burn rate and durable outputs visible.
 */
export function buildIncubationCampaign(
  envelope: PromotionalCreditEnvelope,
  now = new Date(),
): IncubationCampaignPlan {
  const available = Math.max(0, envelope.availableCreditAud);
  const days = daysUntil(envelope.expiresAt, now);
  const stages = STAGES.map((stage) => ({
    ...stage,
    allocationAud: round(available * stage.weight),
  }));

  // absorb rounding residue into export/shutdown so the plan always reconciles.
  const planned = round(stages.reduce((sum, stage) => sum + stage.allocationAud, 0));
  stages[stages.length - 1]!.allocationAud = round(
    stages[stages.length - 1]!.allocationAud + (available - planned),
  );

  const requiredBeforeExecution: string[] = [];
  if (available <= 0) requiredBeforeExecution.push("verify a positive promotional-credit balance");
  if (days <= 0) requiredBeforeExecution.push("verify a future promotional-credit expiry timestamp");
  if (!envelope.paymentFallbackVerified) requiredBeforeExecution.push("verify payment fallback and post-credit billing behaviour");
  if (!envelope.cutoffVerified) requiredBeforeExecution.push("configure quotas, per-job ceilings, scheduled shutdown and an independent cutoff");
  if (!envelope.serviceEligibilityVerified) requiredBeforeExecution.push("verify promotional-credit service eligibility and exclusions");
  requiredBeforeExecution.push("record explicit human authorisation for the cloud run");

  return {
    status: "prepared_not_authorised",
    availableCreditAud: round(available),
    daysToExpiry: days,
    targetDailyBurnAud: days > 0 ? round(available / days) : 0,
    stages,
    requiredBeforeExecution,
    completionConditions: [
      "temporary resources are shut down",
      "costs reconcile against the verified promotional-credit envelope",
      "every run is reproducible or explicitly marked otherwise",
      "supporting, opposing and inconclusive evidence is preserved",
      "all outputs are exported with hashes before expiry",
      "no research output self-ratifies doctrine or deployment state",
    ],
  };
}

export function canRequestExecution(
  envelope: PromotionalCreditEnvelope,
  explicitHumanAuthorisation: boolean,
  now = new Date(),
): boolean {
  return (
    envelope.availableCreditAud > 0 &&
    daysUntil(envelope.expiresAt, now) > 0 &&
    envelope.paymentFallbackVerified &&
    envelope.cutoffVerified &&
    envelope.serviceEligibilityVerified &&
    explicitHumanAuthorisation
  );
}

export function makeResearchRunManifest(input: Omit<ResearchRunManifest, "expectedArtifacts" | "promotionAuthority">): ResearchRunManifest {
  if (!input.id.trim()) throw new Error("run id is required");
  if (!input.seedId.trim()) throw new Error("seed id is required");
  if (!input.question.trim()) throw new Error("research question is required");
  if (!Number.isFinite(input.maximumCostAud) || input.maximumCostAud <= 0) {
    throw new Error("maximumCostAud must be positive and finite");
  }
  if (input.stopConditions.length === 0) throw new Error("at least one stop condition is required");

  return {
    ...input,
    expectedArtifacts: [
      "seed_record",
      "run_manifest",
      "evidence_ledger",
      "challenge_report",
      "promotion_packet",
    ],
    promotionAuthority: "human_review_only",
  };
}
