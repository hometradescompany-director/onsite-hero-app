// Alice Solitaire Chamber — the bounded automated player.
//
// A fixed, hand-written priority rule. It does not learn, adapt or call a
// model: the same seed always produces the same game. Every step it takes
// either places a card on a foundation, turns a face-down card, or shrinks the
// stock, and it refuses a redeal after a pass with no progress, so it always
// stops.

import {
  TABLEAU_PILES,
  applyMove,
  deal,
  encodeMove,
  foundationCount,
  isWon,
  tryMove,
  type KlondikeState,
  type Move,
} from "./engine";

export const PLAYER_VERSION = "greedy-reveal/v1";

/** A model-backed player is not wired. No model is called and no credential is read. */
export const MODEL_PLAYER = {
  enabled: false,
  reason: "No model adapter with an enforced free quota is configured for this chamber.",
} as const;

export type GameOutcome = "won" | "stuck" | "move-limit";

export interface AutoGame {
  readonly seed: string;
  readonly outcome: GameOutcome;
  readonly log: readonly string[];
  readonly foundationCards: number;
}

function redealWouldRepeat(log: readonly string[]): boolean {
  for (let i = log.length - 1; i >= 0; i -= 1) {
    const code = log[i];
    if (code === "R") return true;
    if (code !== "D") return false;
  }
  return false;
}

/** The player's next move, or null when it has nothing left it is willing to do. */
export function nextAutoMove(state: KlondikeState, log: readonly string[]): Move | null {
  if (isWon(state)) return null;

  const wasteUp: Move = { kind: "waste-to-foundation" };
  if (tryMove(state, wasteUp)) return wasteUp;
  for (let from = 0; from < TABLEAU_PILES; from += 1) {
    const move: Move = { kind: "tableau-to-foundation", from };
    if (tryMove(state, move)) return move;
  }

  // Move a whole face-up run only when it turns a face-down card; deepest pile first.
  let best: Move | null = null;
  let bestDepth = 0;
  for (let from = 0; from < TABLEAU_PILES; from += 1) {
    const pile = state.tableau[from];
    if (!pile || pile.down.length <= bestDepth || pile.up.length === 0) continue;
    for (let to = 0; to < TABLEAU_PILES; to += 1) {
      const move: Move = { kind: "tableau-to-tableau", from, to, count: pile.up.length };
      if (tryMove(state, move)) {
        best = move;
        bestDepth = pile.down.length;
        break;
      }
    }
  }
  if (best) return best;

  for (let to = 0; to < TABLEAU_PILES; to += 1) {
    const move: Move = { kind: "waste-to-tableau", to };
    if (tryMove(state, move)) return move;
  }

  if (state.stock.length > 0) return { kind: "draw" };
  if (state.waste.length > 0 && !redealWouldRepeat(log)) return { kind: "recycle" };
  return null;
}

/** Play one seeded game to its end, or to the move limit. */
export function autoPlay(seed: string, maxMoves: number): AutoGame {
  let state = deal(seed);
  const log: string[] = [];
  let outcome: GameOutcome = "move-limit";
  while (log.length < maxMoves) {
    const move = nextAutoMove(state, log);
    if (!move) {
      outcome = isWon(state) ? "won" : "stuck";
      break;
    }
    state = applyMove(state, move);
    log.push(encodeMove(move));
  }
  if (isWon(state)) outcome = "won";
  return { seed, outcome, log, foundationCards: foundationCount(state) };
}
