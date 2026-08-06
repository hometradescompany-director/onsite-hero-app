// Scoreboard — every enduring framework accumulates evidence.
// No permanent winners. No permanent losers. Atlas appears on its own board.

import type { ScoreboardEntry, ScoreboardRow } from "../types";

const clamp01 = (n: number) => (Number.isNaN(n) ? 0 : Math.max(0, Math.min(1, n)));

/** Days after which an unreviewed framework is flagged for audit. */
export const AUDIT_WINDOW_DAYS = 180;

export const ATLAS_SELF_ENTRY_FRAMEWORK = "atlas";

/** The mechanism that decides what becomes knowledge is not exempt from the board. */
export const MIDDLEWARE_SELF_ENTRY_FRAMEWORK = "epistemic-middleware";

const SELF_ENTRY_FRAMEWORKS = [
  ATLAS_SELF_ENTRY_FRAMEWORK,
  MIDDLEWARE_SELF_ENTRY_FRAMEWORK,
] as const;

function rowConfidence(e: ScoreboardEntry): number {
  const mass = e.supportingObservations + e.successfulPredictions * 2;
  const counter = e.contradictions + e.failedPredictions * 2;
  let c = mass === 0 && counter === 0 ? 0.1 : (1 - Math.pow(0.85, mass)) * (1 - Math.min(0.9, counter * 0.12));
  c = clamp01(c - Math.min(0.3, e.unknowns * 0.04));
  return Number(Math.min(c, 0.95).toFixed(3));
}

export function buildScoreboard(entries: ScoreboardEntry[], now = new Date()): ScoreboardRow[] {
  const withAtlas = SELF_ENTRY_FRAMEWORKS.reduce<ScoreboardEntry[]>(
    (acc, framework) =>
      acc.some((e) => e.framework === framework)
        ? acc
        : [
            ...acc,
            {
              framework,
              supportingObservations: 0,
              successfulPredictions: 0,
              failedPredictions: 0,
              contradictions: 0,
              unknowns: 0,
            } satisfies ScoreboardEntry,
          ],
    entries,
  );


  return withAtlas
    .map((e) => {
      const reviewed = e.lastReviewedAt ? Date.parse(e.lastReviewedAt) : NaN;
      const auditOverdue =
        Number.isNaN(reviewed) ||
        now.getTime() - reviewed > AUDIT_WINDOW_DAYS * 24 * 60 * 60 * 1000;
      return { ...e, confidence: rowConfidence(e), eliminated: false as const, auditOverdue };
    })
    .sort((a, b) => b.confidence - a.confidence || a.framework.localeCompare(b.framework));
}
