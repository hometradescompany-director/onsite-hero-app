// Eyes — the double-down gate.
//
// THE RULE
//
//   Let T = the elapsed time from an observation subject's FIRST observation to
//   the moment its evidence first became sufficient. Eyes may not surface an
//   unsolicited recommendation about that subject until 2T has elapsed from the
//   first observation — that is, until it has watched for as long AFTER
//   believing it understood as it watched BEFORE.
//
// WHY IT IS NOT A COSMETIC DELAY
//
//   The failure mode being defended against is confident prescription from a
//   short, unrepresentative window. Doubling the window is a cheap, honest
//   proxy for "has this pattern survived a second look?" — and crucially the
//   gate reads only TIME and EVIDENCE WEIGHT. It never reads confidence, so a
//   lens cannot talk its way past the gate by asserting a high number.
//
// WHAT THE GATE DOES NOT DO
//
//   It does not suppress. A locked recommendation is still returned, still
//   visible, still carries its evidence — labelled `locked` with the reason and
//   the timestamp at which it becomes eligible. Hiding a finding would be its
//   own epistemic failure. It also never blocks a REQUESTED answer: if the
//   operator asks directly, Eyes describes what it sees and states plainly that
//   it has not watched long enough to recommend.
//
// Sufficiency reuses the Fruit Maturity reading from epistemic-middleware
// rather than inventing a second ladder.

import { assessMaturity, MATURITY_THRESHOLDS } from "@/modules/epistemic-middleware/lib/maturity";
import type { PropositionRecord } from "@/modules/epistemic-middleware/types";
import type { EyesObservation } from "./contracts/observation-adapter.v1";
import type { LensResultV1 } from "./contracts/lens-result.v1";
import {
  recommendationConfidence,
  recommendationStanding,
  RECOMMENDATION_CONTRACT,
  type RecommendationDraft,
  type RecommendationV1,
} from "./contracts/recommendation.v1";

/** The multiplier in "2T". Named so the doctrine is greppable, not magic. */
export const DOUBLE_DOWN_MULTIPLIER = 2;

/** Minimum distinct observations before sufficiency can even be considered. */
export const MIN_OBSERVATIONS_FOR_SUFFICIENCY = 6;

export interface SufficiencyReading {
  /** First observation across the evidence base, ISO, or null. */
  firstObservedAt: string | null;
  /** Latest observation, ISO, or null. */
  lastObservedAt: string | null;
  /** When evidence first became sufficient, ISO, or null if never. */
  sufficiencyAt: string | null;
  /** T in milliseconds, or null if sufficiency was never reached. */
  timeToSufficiencyMs: number | null;
  /** firstObservedAt + 2T, ISO, or null. */
  eligibleAt: string | null;
  observationCount: number;
  evidenceWeight: number;
  band: string;
  /** Plain-language account of the reading, shown to the operator verbatim. */
  reason: string;
}

/**
 * Map an Eyes evidence base onto the epistemic-middleware proposition shape so
 * one maturity ladder governs both. Contradictions count toward maturity (they
 * are real interaction) while weakening standing elsewhere — that asymmetry is
 * inherited deliberately, not re-implemented.
 */
function toProposition(
  observations: readonly EyesObservation[],
  lensResults: readonly LensResultV1[],
): PropositionRecord {
  const contradicting = lensResults.reduce((n, r) => n + r.contradictions.length, 0);
  const gaps = lensResults.reduce((n, r) => n + r.coverageGaps.length, 0);
  return {
    id: "eyes.evidence-base",
    claim: "The observed pattern is stable enough to reason about.",
    completedStages: [],
    supportingObservations: Math.max(0, observations.length - contradicting),
    contradictingObservations: contradicting,
    predictionsSucceeded: 0,
    predictionsFailed: 0,
    // A discovered coverage gap is a discovered failure mode of our own seeing.
    failureModesDiscovered: gaps,
    revisions: 0,
    lastReviewedAt: undefined,
  };
}

function sortedTimes(observations: readonly EyesObservation[]): number[] {
  return observations
    .map((o) => Date.parse(o.observedAt))
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b);
}

/**
 * Determine T by replaying the observation sequence in time order and finding
 * the FIRST prefix whose evidence weight clears the `forming` threshold. This
 * is a genuine "when did we first think we understood", not a guess from the
 * final totals.
 */
export function readSufficiency(
  observations: readonly EyesObservation[],
  lensResults: readonly LensResultV1[],
  now: string,
): SufficiencyReading {
  const times = sortedTimes(observations);
  const nowMs = Date.parse(now);
  const overall = assessMaturity(toProposition(observations, lensResults));

  if (times.length === 0) {
    return {
      firstObservedAt: null, lastObservedAt: null, sufficiencyAt: null,
      timeToSufficiencyMs: null, eligibleAt: null, observationCount: 0,
      evidenceWeight: 0, band: "green",
      reason: "Nothing has been observed yet. Eyes has no basis for any statement.",
    };
  }

  const firstMs = times[0]!;
  const lastMs = times[times.length - 1]!;
  const ordered = [...observations].sort(
    (a, b) => Date.parse(a.observedAt) - Date.parse(b.observedAt),
  );

  let sufficiencyMs: number | null = null;
  for (let i = 0; i < ordered.length; i += 1) {
    const prefix = ordered.slice(0, i + 1);
    if (prefix.length < MIN_OBSERVATIONS_FOR_SUFFICIENCY) continue;
    // Prefix weight counts only the evidence that existed at that moment, so
    // gaps discovered later cannot retroactively make Eyes look early-wise.
    const weight = assessMaturity(toProposition(prefix, [])).evidenceWeight;
    if (weight >= MATURITY_THRESHOLDS.forming) {
      sufficiencyMs = Date.parse(ordered[i]!.observedAt);
      break;
    }
  }

  if (sufficiencyMs === null) {
    return {
      firstObservedAt: new Date(firstMs).toISOString(),
      lastObservedAt: new Date(lastMs).toISOString(),
      sufficiencyAt: null, timeToSufficiencyMs: null, eligibleAt: null,
      observationCount: observations.length,
      evidenceWeight: overall.evidenceWeight,
      band: overall.band,
      reason:
        `Evidence has not yet reached sufficiency (weight ${overall.evidenceWeight} of ` +
        `${MATURITY_THRESHOLDS.forming} needed, ${observations.length} observations). ` +
        "Eyes can describe what it has seen but has no grounds to recommend anything.",
    };
  }

  const tMs = sufficiencyMs - firstMs;
  const eligibleMs = firstMs + DOUBLE_DOWN_MULTIPLIER * tMs;
  const watchedMs = Math.max(nowMs, lastMs) - firstMs;

  return {
    firstObservedAt: new Date(firstMs).toISOString(),
    lastObservedAt: new Date(lastMs).toISOString(),
    sufficiencyAt: new Date(sufficiencyMs).toISOString(),
    timeToSufficiencyMs: tMs,
    eligibleAt: new Date(eligibleMs).toISOString(),
    observationCount: observations.length,
    evidenceWeight: overall.evidenceWeight,
    band: overall.band,
    reason:
      `Evidence first became sufficient after ${formatDuration(tMs)} of watching (T). ` +
      `Unsolicited recommendations unlock at 2T — ${formatDuration(DOUBLE_DOWN_MULTIPLIER * tMs)} ` +
      `from the first observation. Watched so far: ${formatDuration(watchedMs)}.`,
  };
}

export function formatDuration(ms: number): string {
  if (ms <= 0) return "no time";
  const minutes = ms / 60000;
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = minutes / 60;
  if (hours < 48) return `${hours.toFixed(hours < 10 ? 1 : 0)} h`;
  return `${Math.round(hours / 24)} days`;
}

export interface GateDecision {
  state: "locked" | "eligible";
  reason: string;
  sufficiencyAt: string | null;
  eligibleAt: string | null;
}

/**
 * The gate. Reads time and evidence weight only — never confidence, never
 * severity, never how badly a lens wants to be heard.
 */
export function evaluateGate(
  trigger: "unsolicited" | "requested",
  reading: SufficiencyReading,
  now: string,
): GateDecision {
  const base = {
    sufficiencyAt: reading.sufficiencyAt,
    eligibleAt: reading.eligibleAt,
  };

  if (reading.sufficiencyAt === null || reading.eligibleAt === null) {
    return {
      ...base,
      state: "locked",
      reason:
        trigger === "requested"
          ? `You asked, so here is what Eyes sees — but it is not a recommendation. ${reading.reason}`
          : reading.reason,
    };
  }

  const nowMs = Date.parse(now);
  const eligibleMs = Date.parse(reading.eligibleAt);

  if (nowMs >= eligibleMs) {
    return {
      ...base,
      state: "eligible",
      reason:
        `Eyes has now watched for at least twice as long as it took to first believe it ` +
        `understood (T = ${formatDuration(reading.timeToSufficiencyMs ?? 0)}). The pattern ` +
        "survived a second look.",
    };
  }

  const remaining = eligibleMs - nowMs;
  const shared =
    `Eyes reached a view after ${formatDuration(reading.timeToSufficiencyMs ?? 0)} of watching, ` +
    `but the double-down rule requires 2T before it offers advice unprompted. ` +
    `${formatDuration(remaining)} of further observation remain.`;

  return {
    ...base,
    state: "locked",
    reason:
      trigger === "requested"
        ? `You asked, so here is the shape of it — stated as description, not advice. ${shared}`
        : shared,
  };
}

/** Seal a draft recommendation, applying standing, confidence and the gate. */
export function sealRecommendation(
  draft: RecommendationDraft,
  reading: SufficiencyReading,
  now: string,
): RecommendationV1 {
  const gate = evaluateGate(draft.trigger, reading, now);
  return {
    contract: RECOMMENDATION_CONTRACT,
    id: draft.id,
    title: draft.title,
    proposal: draft.proposal,
    trigger: draft.trigger,
    basedOnLensResultIds: draft.basedOn.map((r) => r.id),
    evidenceSummary: draft.evidenceSummary,
    standing: recommendationStanding(draft.basedOn),
    confidence: recommendationConfidence(draft.basedOn),
    observationWindow: draft.observationWindow,
    coverageState: draft.coverageState,
    affectedRoles: draft.affectedRoles,
    affectedWorkflows: draft.affectedWorkflows,
    affectedAccounts: draft.affectedAccounts,
    alternatives: draft.alternatives,
    expectedBenefit: draft.expectedBenefit,
    risks: draft.risks,
    costs: draft.costs,
    reversibility: draft.reversibility,
    falsifiedBy: draft.falsifiedBy,
    gate,
    synthetic: draft.basedOn.length > 0 && draft.basedOn.every((r) => r.synthetic),
    createdAt: now,
  };
}
