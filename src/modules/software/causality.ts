// Provenance + Causality layer.
//
// This extends the existing spine (Event → Observation → …) rather than
// creating a parallel one. It adds only the states that were previously
// missing between an observation and an attribution:
//
//   Event → Observation → Hypothesis → Evidence → Attribution → Confidence
//
// Hard rules encoded here:
//  - "A preceded B" is never stored as "A caused B". Temporal precedence is a
//    separate, weaker field than causal strength.
//  - Multiple credible explanations are preserved; a hypothesis set is never
//    collapsed to its leader.
//  - Causal strength is qualitative only. No fabricated numeric certainty.
//  - Anomalies may remain unresolved indefinitely.

import type { Field, ProvenanceRef } from "./types";
import { k, u } from "./types";

// ── Causal discipline ────────────────────────────────────────────────────

/** Qualitative only. Never a number, never narrative intensity. */
export type CausalStrength =
  | "recorded"
  | "correlated"
  | "plausibly-linked"
  | "strongly-supported"
  | "causally-demonstrated";

export const CAUSAL_LADDER: CausalStrength[] = [
  "recorded",
  "correlated",
  "plausibly-linked",
  "strongly-supported",
  "causally-demonstrated",
];

/** How a memory or claim reached the record. Reconstruction is not worthless. */
export type MemoryState =
  | "contemporaneously-documented"
  | "independently-corroborated"
  | "reconstructed"
  | "recollection-only"
  | "inferred"
  | "uncertain"
  | "contradicted"
  | "unresolved";

/** Whether a claim was made before, or matched after, the event it concerns. */
export type TemporalPosture = "prediction" | "retrospective-match" | "contemporaneous" | "unknown";

/** A credible route by which influence could have travelled. */
export type TransmissionPathKind =
  | "communication"
  | "account-access"
  | "repository-access"
  | "transmitted-document"
  | "api-interaction"
  | "meeting"
  | "acknowledged-receipt"
  | "shared-collaborator"
  | "technical-dependency"
  | "none-known";

/**
 * A claim that one actor influenced one artifact. Declaring the pair is what
 * allows transmission-path linking to run automatically: the gate looks for a
 * documented channel between exactly these two objects.
 */
export interface InfluenceClaim {
  actorId: string;
  artifactId: string;
}

export interface TransmissionPath {
  kind: TransmissionPathKind;
  description: string;
  demonstrated: Field<boolean>;
}

// ── Evidence ─────────────────────────────────────────────────────────────

export type EvidenceStance = "supporting" | "contradicting" | "neutral" | "missing";

export interface EvidenceItem {
  id: string;
  statement: string;
  stance: EvidenceStance;
  /** Distinguishes contemporaneous record from later recollection. */
  memoryState: MemoryState;
  earliestTimestamp: Field<string>;
  source: Field<string>;
  artifact: Field<string>;
  provenance: ProvenanceRef;
}

// ── Hypothesis ───────────────────────────────────────────────────────────

export interface Hypothesis {
  id: string;
  /** What this hypothesis tries to explain. */
  aboutObservationIds: string[];
  statement: string;
  /** Present when the hypothesis asserts influence; drives automatic linking. */
  influenceClaim?: InfluenceClaim;
  /** Kept even when disfavoured; the alternative set is never pruned. */
  status: "open" | "favoured" | "disfavoured" | "refuted" | "unresolved";
  strength: CausalStrength;
  transmissionPaths: TransmissionPath[];
  supportingEvidenceIds: string[];
  contradictingEvidenceIds: string[];
  /** What we should see if this explanation is false. */
  counterfactual: string;
  /** The cheapest observation that would separate this from its rival. */
  discriminatingTest: Field<string>;
}

// ── Pattern observation (external similarity) ────────────────────────────

export type SimilarityAxis =
  | "timing"
  | "architecture"
  | "behaviour"
  | "terminology"
  | "api-surface"
  | "permissions"
  | "update-sequence"
  | "dependencies"
  | "public-release-history";

export interface PatternObservation {
  id: string;
  at: string;
  statement: string;
  /** Compared axes, each with what was actually seen. */
  comparedAxes: { axis: SimilarityAxis; note: string }[];
  /** Every explanation on the table, including coincidence. */
  candidateExplanations: string[];
  hypothesisIds: string[];
  /** Present only when someone has proposed influence, never by resemblance. */
  influenceClaim?: InfluenceClaim;
  /** Explicitly NOT an attribution. */
  attributionId?: string;
  status: "open" | "explained" | "unresolved";
}

// ── Anomaly ──────────────────────────────────────────────────────────────

/** An observation not yet explained by the current model. Not proof. */
export interface Anomaly {
  id: string;
  at: string;
  statement: string;
  aboutIds: string[];
  hypothesisIds: string[];
  investigativePriority: "low" | "watch" | "elevated";
  /** Repeated correlation raises priority; it never becomes causation. */
  recurrenceCount: number;
  status: "unresolved" | "explained" | "dormant";
}

// ── Attribution ──────────────────────────────────────────────────────────

export interface Attribution {
  id: string;
  claim: string;
  /** Null actor is legitimate: attribution may remain unresolved. */
  actor: Field<string>;
  hypothesisId: string;
  /** Overrides the hypothesis claim when the attribution names a narrower pair. */
  influenceClaim?: InfluenceClaim;
  strength: CausalStrength;
  temporalPosture: TemporalPosture;
  /** Precedence is recorded separately so it is never read as causation. */
  precedenceNote: string;
  resolvedAt: Field<string>;
}

// ── Evidence bundle ──────────────────────────────────────────────────────

export interface EvidenceBundle {
  id: string;
  claim: string;
  earliestProvenance: Field<string>;
  timeline: { at: string; what: string; posture: TemporalPosture }[];
  evidenceIds: string[];
  strongestAlternativeHypothesisId: Field<string>;
  strongestSupportingEvidenceId: Field<string>;
  strongestContradictoryEvidenceId: Field<string>;
  missingEvidence: string[];
  currentConfidence: CausalStrength;
  nextVerificationStep: string;
}

// ── Declared instances ───────────────────────────────────────────────────

const sessionLog: ProvenanceRef = { source: "session log", confidence: "observed" };
const repoRef = (source: string): ProvenanceRef => ({ source, confidence: "declared" });

export const EVIDENCE: EvidenceItem[] = [
  {
    id: "ev.sync-settings",
    statement: "Lovable sync settings show Endless-Technologies/onsite-hero-app connected.",
    stance: "supporting",
    memoryState: "contemporaneously-documented",
    earliestTimestamp: k("2026-08-22T06:00:00Z", sessionLog),
    source: k("screenshot supplied in session", sessionLog),
    artifact: k("github_sync_settings.jpg", sessionLog),
    provenance: sessionLog,
  },
  {
    id: "ev.git-remote",
    statement: "Sandbox git remote points at Lovable private transport, not at github.com.",
    stance: "contradicting",
    memoryState: "contemporaneously-documented",
    earliestTimestamp: k("2026-08-22T06:05:00Z", sessionLog),
    source: k("git remote -v in sandbox", sessionLog),
    artifact: u("never-existed", "No stored transcript artifact; command output only."),
    provenance: sessionLog,
  },
  {
    id: "ev.pr-numbers",
    statement: "Pull requests 8 and 9 were described as frozen, without a repository qualifier.",
    stance: "neutral",
    memoryState: "recollection-only",
    earliestTimestamp: u("cannot-locate", "Earliest mention timestamp not preserved."),
    source: k("user recollection in conversation", sessionLog),
    artifact: u("cannot-locate", "No PR link captured at the time."),
    provenance: sessionLog,
  },
  {
    id: "ev.pr-listing",
    statement: "A direct listing of open PRs on both candidate repositories.",
    stance: "missing",
    memoryState: "unresolved",
    earliestTimestamp: u("never-existed"),
    source: u("not-yet-declared", "Requires the GitHub connector, which is not linked."),
    artifact: u("never-existed"),
    provenance: { source: "gap analysis", confidence: "inferred" },
  },
  {
    id: "ev.doctrine-first",
    statement:
      "Preserve the Path doctrine was written and committed before the Software Hub was requested.",
    stance: "supporting",
    memoryState: "contemporaneously-documented",
    earliestTimestamp: k("2026-08-21T00:00:00Z", repoRef("mem/doctrine/preserve-the-path.md")),
    source: k("mem/doctrine/preserve-the-path.md", repoRef("mem")),
    artifact: k("mem/doctrine/preserve-the-path.md", repoRef("mem")),
    provenance: repoRef("mem/doctrine"),
  },
];

export const HYPOTHESES: Hypothesis[] = [
  {
    id: "hyp.transport-conflation",
    aboutObservationIds: ["obs.remote-mismatch"],
    statement:
      "The sandbox remote and the GitHub sync are two different transports; nothing was broken by the organisation move.",
    influenceClaim: { actorId: "repo.atlas", artifactId: "dep.github" },
    status: "favoured",
    strength: "strongly-supported",
    transmissionPaths: [
      {
        kind: "technical-dependency",
        description: "Lovable private storage is the sandbox origin by design.",
        demonstrated: k(true, sessionLog),
      },
    ],
    supportingEvidenceIds: ["ev.sync-settings"],
    contradictingEvidenceIds: [],
    counterfactual:
      "If false, pushes made through the Lovable editor would not appear on the GitHub repository.",
    discriminatingTest: k("Compare a commit made in the editor against the GitHub commit list.", sessionLog),
  },
  {
    id: "hyp.sync-broken",
    aboutObservationIds: ["obs.remote-mismatch"],
    statement: "The organisation transfer broke code synchronisation and the settings page is stale.",
    influenceClaim: { actorId: "repo.atlas", artifactId: "dep.github" },
    status: "disfavoured",
    strength: "correlated",
    transmissionPaths: [
      {
        kind: "account-access",
        description: "Repository ownership changed, which can invalidate an app installation.",
        demonstrated: k(true, sessionLog),
      },
    ],
    supportingEvidenceIds: ["ev.git-remote"],
    contradictingEvidenceIds: ["ev.sync-settings"],
    counterfactual: "If false, recent commits appear on GitHub with no manual intervention.",
    discriminatingTest: k("Read the GitHub commit list for the last 24 hours.", sessionLog),
  },
  {
    id: "hyp.pr-onsite",
    aboutObservationIds: ["obs.repo-ambiguity"],
    statement: "Frozen PRs 8 and 9 belong to onsite-hero-app, not to Atlas.",
    influenceClaim: { actorId: "agent.copilot", artifactId: "repo.onsite-hero" },
    status: "open",
    strength: "correlated",
    transmissionPaths: [
      {
        kind: "repository-access",
        description: "onsite-hero-app is the repository currently connected to this workspace.",
        demonstrated: k(true, sessionLog),
      },
    ],
    supportingEvidenceIds: ["ev.sync-settings"],
    contradictingEvidenceIds: ["ev.pr-numbers"],
    counterfactual: "If false, Atlas carries two open PRs numbered 8 and 9.",
    discriminatingTest: k("List open PRs on both repositories once the connector is linked.", sessionLog),
  },
  {
    id: "hyp.pr-atlas",
    aboutObservationIds: ["obs.repo-ambiguity"],
    statement: "Frozen PRs 8 and 9 belong to the Atlas repository as originally described.",
    influenceClaim: { actorId: "agent.copilot", artifactId: "repo.atlas" },
    status: "open",
    strength: "recorded",
    transmissionPaths: [
      {
        kind: "communication",
        description: "The PRs were discussed in the same messages as Atlas work.",
        demonstrated: k(true, sessionLog),
      },
    ],
    supportingEvidenceIds: ["ev.pr-numbers"],
    contradictingEvidenceIds: [],
    counterfactual: "If false, onsite-hero-app carries those PR numbers instead.",
    discriminatingTest: u("not-yet-declared", "Same listing test as the rival hypothesis; not yet run."),
  },
];

export const PATTERNS: PatternObservation[] = [
  {
    id: "pat.ontology-convergence",
    at: "2026-08-22T22:30:00Z",
    statement:
      "Vocabulary in this project (registry, provenance, event spine, evidence) resembles vocabulary appearing in unrelated platform documentation over the same period.",
    comparedAxes: [
      { axis: "terminology", note: "Overlapping nouns; different definitions on inspection." },
      { axis: "timing", note: "Both within the same months; no ordering established." },
      { axis: "architecture", note: "Not compared — no access to the other implementation." },
      { axis: "public-release-history", note: "Not retrieved." },
    ],
    candidateExplanations: [
      "Independent invention from a shared problem",
      "Industry convergence on event-sourced language",
      "Public information diffusion",
      "Shared upstream dependency or vendor rollout",
      "Coincidence",
    ],
    hypothesisIds: [],
    influenceClaim: { actorId: "external.unrelated-platform", artifactId: "repo.atlas" },
    status: "open",
  },
];

export const ANOMALIES: Anomaly[] = [
  {
    id: "ano.transport-divergence",
    at: "2026-08-22T06:10:00Z",
    statement:
      "Two authoritative-looking surfaces disagreed about connection state, and the disagreement recurred across sessions.",
    aboutIds: ["repo.atlas", "dep.github"],
    hypothesisIds: ["hyp.transport-conflation", "hyp.sync-broken"],
    investigativePriority: "watch",
    recurrenceCount: 3,
    status: "explained",
  },
  {
    id: "ano.pr-numbering",
    at: "2026-08-22T06:40:00Z",
    statement: "PR numbers 8 and 9 have no confirmed repository. The reference has survived unresolved.",
    aboutIds: ["chg.pr8", "chg.pr9"],
    hypothesisIds: ["hyp.pr-onsite", "hyp.pr-atlas"],
    investigativePriority: "elevated",
    recurrenceCount: 4,
    status: "unresolved",
  },
];

export const ATTRIBUTIONS: Attribution[] = [
  {
    id: "att.transport",
    claim: "The apparent disconnection was a conflation of two transports, not a broken sync.",
    actor: k("Lovable sandbox transport design", sessionLog),
    hypothesisId: "hyp.transport-conflation",
    strength: "strongly-supported",
    temporalPosture: "contemporaneous",
    precedenceNote:
      "The organisation move preceded the confusion. Precedence is recorded; it is not treated as the cause.",
    resolvedAt: k("2026-08-22T06:20:00Z", sessionLog),
  },
  {
    id: "att.pr-owner",
    claim: "Ownership of frozen PRs 8 and 9.",
    actor: u("status-unknown", "Which repository holds these PRs?"),
    hypothesisId: "hyp.pr-onsite",
    strength: "correlated",
    temporalPosture: "unknown",
    precedenceNote: "Connection to onsite-hero-app was observed after the PRs were mentioned.",
    resolvedAt: u("not-yet-declared"),
  },
];

export const BUNDLES: EvidenceBundle[] = [
  {
    id: "bundle.pr-ownership",
    claim: "Frozen pull requests 8 and 9 belong to onsite-hero-app.",
    earliestProvenance: k("Conversation reference, 2026-08-22", sessionLog),
    timeline: [
      { at: "2026-08-22T02:00:00Z", what: "Atlas repository moved to the organisation.", posture: "contemporaneous" },
      { at: "2026-08-22T05:00:00Z", what: "GitHub App reinstalled at organisation level.", posture: "contemporaneous" },
      { at: "2026-08-22T06:00:00Z", what: "Sync settings show onsite-hero-app connected.", posture: "contemporaneous" },
      { at: "2026-08-22T06:40:00Z", what: "PR numbers matched to the connected repository.", posture: "retrospective-match" },
    ],
    evidenceIds: ["ev.sync-settings", "ev.pr-numbers", "ev.pr-listing"],
    strongestAlternativeHypothesisId: k("hyp.pr-atlas", sessionLog),
    strongestSupportingEvidenceId: k("ev.sync-settings", sessionLog),
    strongestContradictoryEvidenceId: k("ev.pr-numbers", sessionLog),
    missingEvidence: [
      "Open PR listing for Endless-Technologies/Atlas",
      "Open PR listing for Endless-Technologies/onsite-hero-app",
      "Original message containing a PR link",
    ],
    currentConfidence: "correlated",
    nextVerificationStep: "Link the GitHub connector and list open PRs on both repositories.",
  },
  {
    id: "bundle.ontology-similarity",
    claim: "External vocabulary resembling this project's ontology was influenced by it.",
    earliestProvenance: k("mem/doctrine — dated doctrine files precede the observation", repoRef("mem/doctrine")),
    timeline: [
      { at: "2026-08-21T00:00:00Z", what: "Preserve the Path doctrine committed.", posture: "prediction" },
      { at: "2026-08-22T22:30:00Z", what: "External similarity noticed.", posture: "retrospective-match" },
    ],
    evidenceIds: ["ev.doctrine-first"],
    strongestAlternativeHypothesisId: u("not-yet-declared", "Independent invention has no hypothesis record yet."),
    strongestSupportingEvidenceId: k("ev.doctrine-first", repoRef("mem/doctrine")),
    strongestContradictoryEvidenceId: u("never-existed", "No contradictory evidence gathered."),
    missingEvidence: [
      "Any credible transmission path: communication, access, transmitted document or shared collaborator",
      "Dated public release history of the compared material",
    ],
    currentConfidence: "recorded",
    nextVerificationStep:
      "Establish whether any transmission path exists at all. Without one, influence cannot be inferred and the pattern stays an observation.",
  },
];

// ── Helpers ──────────────────────────────────────────────────────────────

export const evidenceById = (id: string) => EVIDENCE.find((e) => e.id === id);
export const hypothesisById = (id: string) => HYPOTHESES.find((h) => h.id === id);

export const CAUSAL_TONE: Record<CausalStrength, string> = {
  recorded: "border-border/60 bg-muted/40 text-muted-foreground",
  correlated: "border-sky-500/30 bg-sky-500/10 text-sky-400",
  "plausibly-linked": "border-amber-500/30 bg-amber-500/10 text-amber-400",
  "strongly-supported": "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  "causally-demonstrated": "border-violet-500/30 bg-violet-500/10 text-violet-400",
};

export const STANCE_TONE: Record<EvidenceStance, string> = {
  supporting: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  contradicting: "border-rose-500/30 bg-rose-500/10 text-rose-400",
  neutral: "border-border/60 bg-muted/40 text-muted-foreground",
  missing: "border-amber-500/30 bg-amber-500/10 text-amber-400",
};
