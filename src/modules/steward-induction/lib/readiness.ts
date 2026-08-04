// Steward Indoctrination — readiness evaluator.
// Pure function. No I/O. Safe on server and client.

import type {
  ReadinessInput,
  ReadinessRecommendation,
  ReadinessResult,
  StewardStandingValue,
} from "../types";

export const DEFAULT_OATH_TEXT = `If you can keep your head when all about you
Are losing theirs and blaming it on you,
If you can trust yourself when all men doubt you,
But make allowance for their doubting too;
If you can wait and not be tired by waiting,
Or being lied about, don't deal in lies,
Or being hated, don't give way to hating,
And yet don't look too good, nor talk too wise:

If you can dream—and not make dreams your master;
If you can think—and not make thoughts your aim;
If you can meet with Triumph and Disaster
And treat those two impostors just the same;
If you can bear to hear the truth you've spoken
Twisted by knaves to make a trap for fools,
Or watch the things you gave your life to, broken,
And stoop and build 'em up with worn-out tools:

If you can make one heap of all your winnings
And risk it on one turn of pitch-and-toss,
And lose, and start again at your beginnings
And never breathe a word about your loss;
If you can force your heart and nerve and sinew
To serve your turn long after they are gone,
And so hold on when there is nothing in you
Except the Will which says to them: 'Hold on!'

If you can talk with crowds and keep your virtue,
Or walk with Kings—nor lose the common touch,
If neither foes nor loving friends can hurt you,
If all men count with you, but none too much;
If you can fill the unforgiving minute
With sixty seconds' worth of distance run,
Yours is the Earth and everything that's in it,
And—which is more—you'll be a Man, my son!`;

export const DEFAULT_MEDIA_LINK =
  "https://www.youtube.com/results?search_query=michael+caine+reads+if+kipling";

const STANDING_ORDER: StewardStandingValue[] = [
  "candidate",
  "aspirant",
  "steward",
  "elder",
];

export function computeReadiness(input: ReadinessInput): ReadinessResult {
  const now = Date.now();
  const contributions: Record<string, number> = {};

  for (const obs of input.observations) {
    const kind = input.kinds[obs.event_name];
    if (!kind) continue;

    if (kind.window_days != null && kind.window_days > 0) {
      const ageDays = (now - new Date(obs.occurred_at).getTime()) / (1000 * 60 * 60 * 24);
      if (ageDays > kind.window_days) continue;
    }

    const value = typeof obs.score_value === "number" ? obs.score_value : 0;
    const weight = typeof kind.weight === "number" ? kind.weight : 1;
    const contribution = value * weight;
    contributions[obs.event_name] = (contributions[obs.event_name] ?? 0) + contribution;
  }

  const score = Number(Object.values(contributions).reduce((a, b) => a + b, 0).toFixed(3));

  let recommendedStanding: StewardStandingValue | null = null;
  for (const standing of STANDING_ORDER) {
    const threshold = input.thresholds[standing];
    if (threshold && score >= threshold.min_score) {
      recommendedStanding = standing;
    }
  }

  let recommendation: ReadinessRecommendation;
  let reason: string;

  if (recommendedStanding === null) {
    recommendation = "hold";
    reason = `Score ${score} is below the candidate threshold. Continue demonstrating steward conduct.`;
  } else if (recommendedStanding === "candidate" || recommendedStanding === "aspirant") {
    recommendation = "candidate";
    reason = `Score ${score} crosses the candidate threshold. Atlas suggests review for induction.`;
  } else {
    recommendation = "ready";
    reason = `Score ${score} crosses the ${recommendedStanding} threshold. Ready for human induction.`;
  }

  return {
    score,
    recommendation,
    recommendedStanding,
    contributions,
    reason,
  };
}
