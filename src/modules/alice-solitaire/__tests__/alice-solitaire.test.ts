import { describe, expect, it } from "vitest";
import {
  DECK_SIZE,
  applyMove,
  deal,
  decodeMove,
  encodeMove,
  fingerprint,
  foundationCount,
  isRed,
  isWon,
  legalMoves,
  rankOf,
  replay,
  shuffledDeck,
  tryMove,
  type KlondikeState,
} from "../engine";
import { MODEL_PLAYER, autoPlay, nextAutoMove } from "../player";
import { advanceRun, createRun, parseRunLimits, restoreRun, setRunStatus, type RunLimits } from "../run";
import { ChamberLedger, LocalWitnessStore, MAX_RECEIPTS, runRelationships, type KeyValueStorage } from "../receipts";

const cardCount = (state: KlondikeState): number =>
  state.stock.length +
  state.waste.length +
  foundationCount(state) +
  state.tableau.reduce((sum, pile) => sum + pile.down.length + pile.up.length, 0);

const limits: RunLimits = { maxGames: 6, maxMovesPerGame: 600, maxDurationMs: 60_000 };

function memoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => void map.set(key, value) };
}

describe("Klondike deal", () => {
  it("deals the same layout for the same seed and a different one for another seed", () => {
    expect(fingerprint(deal("alice-1"))).toBe(fingerprint(deal("alice-1")));
    expect(fingerprint(deal("alice-1"))).not.toBe(fingerprint(deal("alice-2")));
  });

  it("deals all 52 cards once: seven piles of 1..7 with one face up, 24 in stock", () => {
    const state = deal("alice-1");
    expect([...shuffledDeck("alice-1")].sort((a, b) => a - b)).toEqual(Array.from({ length: DECK_SIZE }, (_, i) => i));
    expect(state.tableau.map((pile) => pile.down.length)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(state.tableau.every((pile) => pile.up.length === 1)).toBe(true);
    expect(state.stock).toHaveLength(24);
  });
});

describe("Klondike legal moves", () => {
  const base: KlondikeState = {
    stock: [],
    waste: [],
    foundations: [0, 0, 0, 0],
    tableau: Array.from({ length: 7 }, () => ({ down: [], up: [] })),
  };
  const withPiles = (piles: Record<number, { down?: number[]; up: number[] }>, extra: Partial<KlondikeState> = {}) => ({
    ...base,
    ...extra,
    tableau: base.tableau.map((pile, i) => (piles[i] ? { down: piles[i]?.down ?? [], up: piles[i]?.up ?? [] } : pile)),
  });
  // spades 0-12, hearts 13-25, diamonds 26-38, clubs 39-51
  const sixSpades = 5, sevenHearts = 19, sevenClubs = 45, kingHearts = 25, queenHearts = 24, aceHearts = 13, twoHearts = 14;

  it("accepts a lower card of the opposite colour and refuses the same colour", () => {
    const onRed = withPiles({ 0: { up: [sixSpades] }, 1: { up: [sevenHearts] } });
    expect(tryMove(onRed, { kind: "tableau-to-tableau", from: 0, to: 1, count: 1 })).not.toBeNull();
    const onBlack = withPiles({ 0: { up: [sixSpades] }, 1: { up: [sevenClubs] } });
    expect(isRed(sevenClubs)).toBe(false);
    expect(tryMove(onBlack, { kind: "tableau-to-tableau", from: 0, to: 1, count: 1 })).toBeNull();
  });

  it("lets only a King start an empty pile", () => {
    const state = withPiles({ 0: { up: [kingHearts] }, 1: { up: [queenHearts] } });
    expect(tryMove(state, { kind: "tableau-to-tableau", from: 0, to: 2, count: 1 })).not.toBeNull();
    expect(tryMove(state, { kind: "tableau-to-tableau", from: 1, to: 2, count: 1 })).toBeNull();
  });

  it("builds foundations from the Ace up in suit and turns the card beneath", () => {
    const state = withPiles({ 0: { down: [sevenClubs], up: [aceHearts] }, 1: { up: [twoHearts] } });
    expect(tryMove(state, { kind: "tableau-to-foundation", from: 1 })).toBeNull();
    const afterAce = applyMove(state, { kind: "tableau-to-foundation", from: 0 });
    expect(afterAce.foundations).toEqual([0, 1, 0, 0]);
    expect(afterAce.tableau[0]).toEqual({ down: [], up: [sevenClubs] });
    expect(tryMove(afterAce, { kind: "tableau-to-foundation", from: 1 })).not.toBeNull();
  });

  it("draws one card at a time and redeals only an empty stock", () => {
    const state = { ...base, stock: [1, 2, 3] };
    expect(tryMove(state, { kind: "recycle" })).toBeNull();
    let next = state as KlondikeState;
    for (let i = 0; i < 3; i += 1) next = applyMove(next, { kind: "draw" });
    expect(next.waste).toEqual([3, 2, 1]);
    expect(tryMove(next, { kind: "draw" })).toBeNull();
    expect(applyMove(next, { kind: "recycle" }).stock).toEqual([1, 2, 3]);
  });

  it("refuses out-of-range piles and throws on an illegal apply", () => {
    const state = deal("alice-1");
    expect(tryMove(state, { kind: "waste-to-tableau", to: 9 })).toBeNull();
    expect(() => applyMove(state, { kind: "waste-to-foundation" })).toThrow(/Illegal/);
  });

  it("lists only moves the engine accepts, and every one keeps 52 cards", () => {
    const state = deal("alice-7");
    const moves = legalMoves(state);
    expect(moves.length).toBeGreaterThan(0);
    for (const move of moves) {
      expect(cardCount(applyMove(state, move))).toBe(DECK_SIZE);
      expect(decodeMove(encodeMove(move))).toEqual(move);
    }
    expect(rankOf(kingHearts)).toBe(12);
  });
});

describe("automated player", () => {
  it("plays the same game for the same seed and its log replays to the same state", () => {
    const first = autoPlay("alice-3", 600);
    const second = autoPlay("alice-3", 600);
    expect(second.log).toEqual(first.log);
    const rebuilt = replay("alice-3", first.log);
    expect(foundationCount(rebuilt)).toBe(first.foundationCards);
    expect(cardCount(rebuilt)).toBe(DECK_SIZE);
  });

  it("always ends, and reports won only for a finished board", () => {
    for (let i = 0; i < 40; i += 1) {
      const game = autoPlay(`bounded-${i}`, 2_000);
      expect(game.outcome).not.toBe("move-limit");
      const state = replay(game.seed, game.log);
      expect(game.outcome === "won").toBe(isWon(state));
      if (game.outcome === "stuck") expect(nextAutoMove(state, game.log)).toBeNull();
    }
  });

  it("stops at the move limit", () => {
    const game = autoPlay("alice-3", 5);
    expect(game.log).toHaveLength(5);
    expect(game.outcome).toBe("move-limit");
  });

  it("has no model player enabled", () => {
    expect(MODEL_PLAYER.enabled).toBe(false);
  });
});

describe("populate run", () => {
  it("requires every limit and refuses more than 24 hours", () => {
    expect(parseRunLimits({ maxGames: "", maxMovesPerGame: 500, maxHours: 1 })).toHaveProperty("error");
    expect(parseRunLimits({ maxGames: 10, maxMovesPerGame: 500, maxHours: 25 })).toHaveProperty("error");
    expect(parseRunLimits({ maxGames: 10, maxMovesPerGame: 500, maxHours: 24 })).toEqual({
      maxGames: 10,
      maxMovesPerGame: 500,
      maxDurationMs: 86_400_000,
    });
  });

  it("stops at the game limit and gives the same totals however it is stepped", () => {
    let stepped = createRun("run-a", "base", limits, "2026-12-22T00:00:00.000Z");
    while (stepped.status === "running") stepped = advanceRun(stepped, 2, 10);
    const atOnce = advanceRun(createRun("run-b", "base", limits, "2026-12-22T00:00:00.000Z"), 100, 10);
    expect(stepped.gamesPlayed).toBe(6);
    expect(stepped.status).toBe("completed");
    expect(stepped.endReason).toBe("Game limit reached.");
    expect([atOnce.gamesWon, atOnce.gamesStuck, atOnce.totalMoves]).toEqual([
      stepped.gamesWon,
      stepped.gamesStuck,
      stepped.totalMoves,
    ]);
  });

  it("stops at the time limit, does nothing while paused, and never resumes by itself", () => {
    const run = createRun("run-c", "base", { ...limits, maxDurationMs: 100 }, "2026-12-22T00:00:00.000Z");
    const timedOut = advanceRun(run, 1, 150);
    expect(timedOut.status).toBe("completed");
    expect(timedOut.endReason).toBe("Time limit reached.");
    expect(timedOut.gamesPlayed).toBe(0);
    const paused = setRunStatus(run, "paused");
    expect(advanceRun(paused, 5, 50)).toBe(paused);
    expect(restoreRun(run).status).toBe("paused");
  });
});

describe("chamber receipts", () => {
  it("seals chained, signed receipts that survive a reload and verify intact", async () => {
    const storage = memoryStorage();
    const ledger = await ChamberLedger.open(new LocalWitnessStore(storage));
    const [started, finished] = await Promise.all([
      ledger.record({ event: "run.started", subjectId: "run-a", facts: { baseSeed: "base" }, relationships: runRelationships("run-a") }),
      ledger.record({ event: "run.completed", subjectId: "run-a", facts: { gamesPlayed: 6 } }),
    ]);
    expect(started.sequence + 1).toBe(finished.sequence);
    expect(finished.previousEntryHash).toBe(started.entryHash);
    expect(started.signature.absent).toBe(false);

    const reopened = await ChamberLedger.open(new LocalWitnessStore(storage));
    const report = await reopened.verify();
    expect(report.entryCount).toBe(2);
    expect(report.intact).toBe(true);
    const third = await reopened.record({ event: "run.started", subjectId: "run-b", facts: {} });
    expect(third.deviceId).toBe(started.deviceId);
  });

  it("is detected when a stored receipt is altered", async () => {
    const storage = memoryStorage();
    const ledger = await ChamberLedger.open(new LocalWitnessStore(storage));
    await ledger.record({ event: "run.completed", subjectId: "run-a", facts: { gamesWon: 1 } });
    const key = "alice-solitaire:witness:v1:entries";
    storage.setItem(key, (storage.getItem(key) ?? "").replace('\\"gamesWon\\":1', '\\"gamesWon\\":9'));
    expect((await ledger.verify()).intact).toBe(false);
  });

  it("refuses receipts past the ledger limit", async () => {
    const storage = memoryStorage();
    const store = new LocalWitnessStore(storage);
    const ledger = await ChamberLedger.open(store);
    const entry = await ledger.record({ event: "run.started", subjectId: "run-a", facts: {} });
    storage.setItem(
      "alice-solitaire:witness:v1:entries",
      JSON.stringify(Array.from({ length: MAX_RECEIPTS }, (_, i) => ({ ...entry, entryId: `filler-${i}` }))),
    );
    await expect(store.appendEntry({ ...entry, entryId: "one-more" })).rejects.toThrow(/limit/);
  });
});
