import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  apply, capacity, carried, GOODS, HALLS, newGame, priceOf, replay, stateHash, TERM_DAYS,
  type GameCommand, type GameState,
} from "./game";

// A test-only generator, separate from the game's own, to produce arbitrary command streams.
function stream(seed: number) {
  let s = seed >>> 0;
  return (n: number) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s % n;
  };
}

function randomCommand(next: (n: number) => number): GameCommand {
  const kind = next(6);
  if (kind === 0) return { type: "buy", good: next(GOODS.length + 1), quantity: next(12) };
  if (kind === 1) return { type: "sell", good: next(GOODS.length + 1), quantity: next(12) };
  if (kind === 2) return { type: "repay", amount: next(300) };
  if (kind === 3) return { type: "choose", option: next(3) };
  return { type: "travel", to: next(HALLS.length + 1) };
}

function play(seed: number, steps: number) {
  const next = stream(seed ^ 0xabcdef);
  let state = newGame(seed);
  const accepted: GameCommand[] = [];
  const seen: GameState[] = [state];
  for (let i = 0; i < steps; i++) {
    const command = randomCommand(next);
    const before = stateHash(state);
    const outcome = apply(state, command);
    if (outcome.ok) {
      state = outcome.state;
      accepted.push(command);
      seen.push(state);
    } else {
      // Permission is distinct from execution: a refused command changes nothing.
      expect(stateHash(state)).toBe(before);
    }
  }
  return { state, accepted, seen };
}

describe("text game kernel", () => {
  test("the same seed and commands always give the same state", () => {
    for (const seed of [1, 42, 20261218, 0xffffffff]) {
      const a = play(seed, 600);
      const b = play(seed, 600);
      expect(stateHash(a.state)).toBe(stateHash(b.state));
    }
  });

  test("a saved command log replays to the identical state", () => {
    const live = play(7, 600);
    const again = replay(7, live.accepted);
    expect(again.refused).toBe(0);
    expect(again.state).toEqual(live.state);
  });

  test("different seeds give different worlds", () => {
    const prices = (seed: number) => GOODS.map((_, g) => HALLS.map((_, h) => priceOf(newGame(seed), g, h))).join();
    expect(prices(1)).not.toBe(prices(2));
  });

  test("coin, debt and stock never go negative and the satchel never overfills", () => {
    for (const seed of [3, 99, 123456]) {
      for (const s of play(seed, 800).seen) {
        expect(s.coin).toBeGreaterThanOrEqual(0);
        expect(s.debt).toBeGreaterThanOrEqual(0);
        expect(Math.min(...s.satchel)).toBeGreaterThanOrEqual(0);
        expect(carried(s)).toBeLessThanOrEqual(capacity(s));
        expect(Number.isSafeInteger(s.coin) && Number.isSafeInteger(s.debt)).toBe(true);
        expect(s.day).toBeGreaterThanOrEqual(1);
        expect(s.day).toBeLessThanOrEqual(TERM_DAYS);
      }
    }
  });

  test("the term halts at its last day and then refuses every command", () => {
    let state = newGame(11);
    for (let i = 0; i < 200 && !state.ended; i++) {
      const outcome = apply(state, state.pending !== null ? { type: "choose", option: 0 } : { type: "travel", to: (state.hall + 1) % HALLS.length });
      if (outcome.ok) state = outcome.state;
    }
    expect(state.ended).toBe("term_complete");
    expect(apply(state, { type: "travel", to: 0 })).toEqual({ ok: false, reason: "term_over" });
    expect(apply(state, { type: "buy", good: 0, quantity: 1 })).toEqual({ ok: false, reason: "term_over" });
  });

  test("an encounter must be answered before anything else", () => {
    let state = newGame(5);
    for (let i = 0; i < 100 && state.pending === null; i++) {
      const outcome = apply(state, { type: "travel", to: (state.hall + 1) % HALLS.length });
      if (outcome.ok) state = outcome.state;
    }
    expect(state.pending).not.toBeNull();
    expect(apply(state, { type: "travel", to: (state.hall + 1) % HALLS.length })).toEqual({ ok: false, reason: "encounter_pending" });
    expect(apply(state, { type: "choose", option: 2 })).toEqual({ ok: false, reason: "bad_option" });
  });

  test("trading is exact: buying then selling at the same price returns the coin", () => {
    const start = newGame(8);
    const bought = apply(start, { type: "buy", good: 0, quantity: 3 });
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    const sold = apply(bought.state, { type: "sell", good: 0, quantity: 3 });
    expect(sold.ok && sold.state.coin).toBe(start.coin);
    expect(apply(start, { type: "sell", good: 0, quantity: 1 })).toEqual({ ok: false, reason: "not_held" });
    expect(apply(start, { type: "buy", good: 5, quantity: 40 })).toEqual({ ok: false, reason: "not_enough_coin" });
  });

  test("the game kernel can reach no sensor, storage, clock or network", () => {
    const source = readFileSync(join(import.meta.dir, "game.ts"), "utf8");
    expect(source).not.toMatch(/^\s*import\s/m);
    expect(source).not.toMatch(/require\(|Date\.|Math\.random|fetch\(|AsyncStorage|aether-sensors/);
  });
});
