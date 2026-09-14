// Diamond — finding lifecycle and confidence discipline.
//
// Observation, suspicion and confirmation are different facts. Diamond never
// lets a probe result promote itself, and never reports certainty.

import type { FindingSeverity, FindingStanding, RetestRecord } from "../types";

/** Permitted transitions. Anything absent from this map is refused. */
export const STANDING_TRANSITIONS: ReadonlyMap<FindingStanding, readonly FindingStanding[]> = new Map([
  ["observation", ["suspected_vulnerability", "refuted"]],
  ["suspected_vulnerability", ["confirmed_vulnerability", "refuted", "observation"]],
  ["confirmed_vulnerability", ["remediation_pending", "refuted"]],
  ["remediation_pending", ["remediated", "confirmed_vulnerability"]],
  ["remediated", ["verified_fixed", "confirmed_vulnerability"]],
  ["verified_fixed", ["confirmed_vulnerability"]],
  ["refuted", ["observation"]],
]);

export interface TransitionVerdict {
  ok: boolean;
  reason: string;
  /** Transitions that carry consequence for the target owner need a human. */
  requiresHuman: boolean;
}

export function canTransition(
  from: FindingStanding,
  to: FindingStanding,
  opts: { hasReproduction?: boolean; hasRetestEvidence?: boolean; retestRecord?: RetestRecord } = {},
): TransitionVerdict {
  const allowed = STANDING_TRANSITIONS.get(from) ?? [];
  if (!allowed.includes(to)) {
    return { ok: false, requiresHuman: false, reason: `'${from}' may not become '${to}'.` };
  }
  if (to === "confirmed_vulnerability" && !opts.hasReproduction) {
    return {
      ok: false,
      requiresHuman: true,
      reason: "Confirmation requires recorded reproduction evidence. A suspicion is not a confirmation.",
    };
  }
  if (to === "verified_fixed") {
    // Accept either the legacy boolean or a typed RetestRecord.
    const hasEvidence = opts.hasRetestEvidence || (opts.retestRecord !== undefined);
    if (!hasEvidence) {
      return {
        ok: false,
        requiresHuman: false,
        reason: "A fix is verified only by a recorded retest, not by a claim that it was fixed.",
      };
    }
    // A failed or inconclusive retest preserves the evidence but does not
    // allow the transition to verified_fixed: the finding must remain
    // remediated until a passing retest is recorded.
    if (opts.retestRecord && opts.retestRecord.outcome !== "pass") {
      return {
        ok: false,
        requiresHuman: false,
        reason: `Retest outcome was '${opts.retestRecord.outcome}' — the fix has not yet held. Evidence is preserved; the finding stays at '${from}'.`,
      };
    }
  }
  return {
    ok: true,
    requiresHuman: to === "confirmed_vulnerability" || to === "refuted",
    reason: `'${from}' → '${to}' is a permitted transition.`,
  };
}

/**
 * Return every valid next standing from the current one. Useful for operator
 * UI rendering — the console can show exactly which transitions are open
 * without guessing.
 */
export function permittedNextStandings(from: FindingStanding): readonly FindingStanding[] {
  return STANDING_TRANSITIONS.get(from) ?? [];
}

/**
 * Confidence ceilings by standing. Diamond never returns 1: a test proves a
 * response, not the absence of every other explanation.
 */
export const CONFIDENCE_CEILING: ReadonlyMap<FindingStanding, number> = new Map([
  ["observation", 0.6],
  ["suspected_vulnerability", 0.7],
  ["confirmed_vulnerability", 0.95],
  ["remediation_pending", 0.95],
  ["remediated", 0.8],
  ["verified_fixed", 0.9],
  ["refuted", 0.5],
]);

export function clampConfidence(standing: FindingStanding, raw: number): number {
  const ceiling = CONFIDENCE_CEILING.get(standing) ?? 0.5;
  if (!Number.isFinite(raw) || raw <= 0) return 0.1;
  return Math.min(Math.round(Math.min(raw, ceiling) * 100) / 100, ceiling);
}

/**
 * Severity as reported, not as feared. An unconfirmed finding is never allowed
 * to present at its worst-case severity.
 */
const SEVERITY_ORDER: readonly FindingSeverity[] = ["info", "low", "medium", "high", "critical"];

export function reportedSeverity(standing: FindingStanding, potential: FindingSeverity): FindingSeverity {
  const idx = SEVERITY_ORDER.indexOf(potential);
  if (standing === "confirmed_vulnerability" || standing === "remediation_pending") return potential;
  if (standing === "refuted" || standing === "verified_fixed") return "info";
  // Observation and suspicion are reported one rung below their potential.
  return SEVERITY_ORDER[Math.max(0, idx - 1)]!;
}

export function severityRank(severity: FindingSeverity): number {
  return SEVERITY_ORDER.indexOf(severity);
}
