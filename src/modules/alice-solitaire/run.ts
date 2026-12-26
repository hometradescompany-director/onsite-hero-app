// Alice Solitaire Chamber — a populate run: many seeded games played by the
// automated player inside limits the person starting it must state.
//
// Pure: the caller supplies the run id, the clock reading and the elapsed
// time. Because every game is derived from the base seed and its index, a
// run's totals can be recomputed by anyone from the base seed and game count.

import { autoPlay, type GameOutcome } from "./player";

export interface RunLimits {
  readonly maxGames: number;
  readonly maxMovesPerGame: number;
  /** Counted only while the run is actually playing. */
  readonly maxDurationMs: number;
}

export const LIMIT_BOUNDS = {
  maxGames: { min: 1, max: 100_000 },
  maxMovesPerGame: { min: 10, max: 2_000 },
  maxHours: { min: 1 / 60, max: 24 },
} as const;

export type RunStatus = "running" | "paused" | "completed" | "stopped";

export interface GameResult {
  readonly seed: string;
  readonly outcome: GameOutcome;
  readonly moves: number;
  readonly foundationCards: number;
}

export interface ChamberRun {
  readonly runId: string;
  readonly baseSeed: string;
  readonly limits: RunLimits;
  readonly status: RunStatus;
  readonly startedAt: string;
  readonly activeMs: number;
  readonly gamesPlayed: number;
  readonly gamesWon: number;
  readonly gamesStuck: number;
  readonly totalMoves: number;
  readonly endReason: string | null;
  /** The most recent games only; totals above cover the whole run. */
  readonly recent: readonly GameResult[];
}

export const RECENT_GAMES_KEPT = 30;

export interface RunLimitInput {
  readonly maxGames: unknown;
  readonly maxMovesPerGame: unknown;
  readonly maxHours: unknown;
}

/** Every limit must be stated and inside its bound; nothing is defaulted. */
export function parseRunLimits(input: RunLimitInput): RunLimits | { readonly error: string } {
  const games = Number(input.maxGames);
  const moves = Number(input.maxMovesPerGame);
  const hours = Number(input.maxHours);
  const { maxGames, maxMovesPerGame, maxHours } = LIMIT_BOUNDS;
  if (!Number.isInteger(games) || games < maxGames.min || games > maxGames.max)
    return { error: `Games must be a whole number from ${maxGames.min} to ${maxGames.max}.` };
  if (!Number.isInteger(moves) || moves < maxMovesPerGame.min || moves > maxMovesPerGame.max)
    return { error: `Moves per game must be a whole number from ${maxMovesPerGame.min} to ${maxMovesPerGame.max}.` };
  if (!Number.isFinite(hours) || hours < maxHours.min || hours > maxHours.max)
    return { error: "Hours must be between one minute (0.017) and 24." };
  return { maxGames: games, maxMovesPerGame: moves, maxDurationMs: Math.round(hours * 3_600_000) };
}

export const gameSeed = (baseSeed: string, index: number): string => `${baseSeed}#${index}`;

export function createRun(runId: string, baseSeed: string, limits: RunLimits, startedAt: string): ChamberRun {
  return {
    runId,
    baseSeed,
    limits,
    status: "running",
    startedAt,
    activeMs: 0,
    gamesPlayed: 0,
    gamesWon: 0,
    gamesStuck: 0,
    totalMoves: 0,
    endReason: null,
    recent: [],
  };
}

function limitReached(run: ChamberRun): string | null {
  if (run.gamesPlayed >= run.limits.maxGames) return "Game limit reached.";
  if (run.activeMs >= run.limits.maxDurationMs) return "Time limit reached.";
  return null;
}

/** Play up to `gamesThisStep` more games, then stop the run if a limit is met. */
export function advanceRun(run: ChamberRun, gamesThisStep: number, elapsedMs: number): ChamberRun {
  if (run.status !== "running") return run;
  let next: ChamberRun = { ...run, activeMs: run.activeMs + Math.max(0, elapsedMs) };
  for (let i = 0; i < gamesThisStep && !limitReached(next); i += 1) {
    const game = autoPlay(gameSeed(next.baseSeed, next.gamesPlayed), next.limits.maxMovesPerGame);
    const result: GameResult = {
      seed: game.seed,
      outcome: game.outcome,
      moves: game.log.length,
      foundationCards: game.foundationCards,
    };
    next = {
      ...next,
      gamesPlayed: next.gamesPlayed + 1,
      gamesWon: next.gamesWon + (game.outcome === "won" ? 1 : 0),
      gamesStuck: next.gamesStuck + (game.outcome === "stuck" ? 1 : 0),
      totalMoves: next.totalMoves + game.log.length,
      recent: [...next.recent, result].slice(-RECENT_GAMES_KEPT),
    };
  }
  const reason = limitReached(next);
  return reason ? { ...next, status: "completed", endReason: reason } : next;
}

export function setRunStatus(run: ChamberRun, status: RunStatus, endReason: string | null = null): ChamberRun {
  if (run.status === "completed" || run.status === "stopped") return run;
  return { ...run, status, endReason };
}

/** A run restored from storage never continues on its own. */
export function restoreRun(run: ChamberRun): ChamberRun {
  return run.status === "running" ? { ...run, status: "paused", endReason: "Paused when the page was closed." } : run;
}

export const runFacts = (run: ChamberRun): Record<string, string | number> => ({
  baseSeed: run.baseSeed,
  gamesPlayed: run.gamesPlayed,
  gamesWon: run.gamesWon,
  gamesStuck: run.gamesStuck,
  totalMoves: run.totalMoves,
  activeMs: Math.round(run.activeMs),
  maxGames: run.limits.maxGames,
  maxMovesPerGame: run.limits.maxMovesPerGame,
  maxDurationMs: run.limits.maxDurationMs,
});
