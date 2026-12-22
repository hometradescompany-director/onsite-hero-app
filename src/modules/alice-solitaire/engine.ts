// Alice Solitaire Chamber — Klondike kernel (draw one, unlimited redeals).
//
// Pure and deterministic: imports nothing, reads no clock and no randomness
// beyond the seed. A game is fully described by its seed plus its move log, so
// any state can be rebuilt and checked by replay.

export const ENGINE_VERSION = "klondike-draw1/v1";

/** 0..51. Suit = floor(card / 13), rank = card % 13 (0 = Ace, 12 = King). */
export type Card = number;

export const SUIT_NAMES = ["spades", "hearts", "diamonds", "clubs"] as const;
export const RANK_NAMES = [
  "Ace", "Two", "Three", "Four", "Five", "Six", "Seven",
  "Eight", "Nine", "Ten", "Jack", "Queen", "King",
] as const;

export const TABLEAU_PILES = 7;
export const DECK_SIZE = 52;

export const suitOf = (card: Card): number => Math.floor(card / 13);
export const rankOf = (card: Card): number => card % 13;
export const isRed = (card: Card): boolean => suitOf(card) === 1 || suitOf(card) === 2;
export const cardName = (card: Card): string =>
  `${RANK_NAMES[rankOf(card)] ?? "?"} of ${SUIT_NAMES[suitOf(card)] ?? "?"}`;

export interface TableauPile {
  readonly down: readonly Card[];
  readonly up: readonly Card[];
}

export interface KlondikeState {
  /** Draws come from the end. */
  readonly stock: readonly Card[];
  /** Playable card is the last one. */
  readonly waste: readonly Card[];
  /** Cards placed per suit, 0..13. */
  readonly foundations: readonly number[];
  readonly tableau: readonly TableauPile[];
}

export type Move =
  | { readonly kind: "draw" }
  | { readonly kind: "recycle" }
  | { readonly kind: "waste-to-foundation" }
  | { readonly kind: "waste-to-tableau"; readonly to: number }
  | { readonly kind: "tableau-to-foundation"; readonly from: number }
  | { readonly kind: "tableau-to-tableau"; readonly from: number; readonly to: number; readonly count: number }
  | { readonly kind: "foundation-to-tableau"; readonly suit: number; readonly to: number };

function seedToInt(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mulberry32(start: number): () => number {
  let a = start;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffledDeck(seed: string): Card[] {
  const deck: Card[] = Array.from({ length: DECK_SIZE }, (_, i) => i);
  const random = mulberry32(seedToInt(seed));
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const a = deck[i] as Card;
    deck[i] = deck[j] as Card;
    deck[j] = a;
  }
  return deck;
}

export function deal(seed: string): KlondikeState {
  const deck = shuffledDeck(seed);
  const tableau: TableauPile[] = [];
  let position = 0;
  for (let pile = 0; pile < TABLEAU_PILES; pile += 1) {
    const cards = deck.slice(position, position + pile + 1);
    position += pile + 1;
    tableau.push({ down: cards.slice(0, pile), up: cards.slice(pile) });
  }
  return { stock: deck.slice(position), waste: [], foundations: [0, 0, 0, 0], tableau };
}

const validPile = (index: number): boolean =>
  Number.isInteger(index) && index >= 0 && index < TABLEAU_PILES;

function fitsOnPile(card: Card, pile: TableauPile): boolean {
  const top = pile.up[pile.up.length - 1];
  if (top === undefined) return pile.down.length === 0 && rankOf(card) === 12;
  return isRed(top) !== isRed(card) && rankOf(top) === rankOf(card) + 1;
}

const fitsOnFoundation = (state: KlondikeState, card: Card): boolean =>
  state.foundations[suitOf(card)] === rankOf(card);

/** Turning the next face-down card is part of the move, never a separate choice. */
function reveal(pile: TableauPile): TableauPile {
  if (pile.up.length > 0 || pile.down.length === 0) return pile;
  return { down: pile.down.slice(0, -1), up: pile.down.slice(-1) };
}

function setPile(tableau: readonly TableauPile[], index: number, pile: TableauPile): TableauPile[] {
  return tableau.map((existing, i) => (i === index ? pile : existing));
}

function raiseFoundation(foundations: readonly number[], suit: number, by: number): number[] {
  return foundations.map((count, i) => (i === suit ? count + by : count));
}

/** The state after a move, or null when the move is not legal. */
export function tryMove(state: KlondikeState, move: Move): KlondikeState | null {
  switch (move.kind) {
    case "draw": {
      const card = state.stock[state.stock.length - 1];
      if (card === undefined) return null;
      return { ...state, stock: state.stock.slice(0, -1), waste: [...state.waste, card] };
    }
    case "recycle": {
      if (state.stock.length > 0 || state.waste.length === 0) return null;
      return { ...state, stock: [...state.waste].reverse(), waste: [] };
    }
    case "waste-to-foundation": {
      const card = state.waste[state.waste.length - 1];
      if (card === undefined || !fitsOnFoundation(state, card)) return null;
      return {
        ...state,
        waste: state.waste.slice(0, -1),
        foundations: raiseFoundation(state.foundations, suitOf(card), 1),
      };
    }
    case "waste-to-tableau": {
      const card = state.waste[state.waste.length - 1];
      const target = validPile(move.to) ? state.tableau[move.to] : undefined;
      if (card === undefined || !target || !fitsOnPile(card, target)) return null;
      return {
        ...state,
        waste: state.waste.slice(0, -1),
        tableau: setPile(state.tableau, move.to, { down: target.down, up: [...target.up, card] }),
      };
    }
    case "tableau-to-foundation": {
      const source = validPile(move.from) ? state.tableau[move.from] : undefined;
      const card = source?.up[source.up.length - 1];
      if (!source || card === undefined || !fitsOnFoundation(state, card)) return null;
      return {
        ...state,
        foundations: raiseFoundation(state.foundations, suitOf(card), 1),
        tableau: setPile(state.tableau, move.from, reveal({ down: source.down, up: source.up.slice(0, -1) })),
      };
    }
    case "tableau-to-tableau": {
      if (!validPile(move.from) || !validPile(move.to) || move.from === move.to) return null;
      const source = state.tableau[move.from];
      const target = state.tableau[move.to];
      if (!source || !target) return null;
      if (!Number.isInteger(move.count) || move.count < 1 || move.count > source.up.length) return null;
      const moving = source.up.slice(source.up.length - move.count);
      const lead = moving[0];
      if (lead === undefined || !fitsOnPile(lead, target)) return null;
      const lifted = setPile(
        state.tableau,
        move.from,
        reveal({ down: source.down, up: source.up.slice(0, source.up.length - move.count) }),
      );
      return { ...state, tableau: setPile(lifted, move.to, { down: target.down, up: [...target.up, ...moving] }) };
    }
    case "foundation-to-tableau": {
      if (!Number.isInteger(move.suit) || move.suit < 0 || move.suit > 3) return null;
      const count = state.foundations[move.suit] ?? 0;
      const target = validPile(move.to) ? state.tableau[move.to] : undefined;
      if (count === 0 || !target) return null;
      const card = move.suit * 13 + count - 1;
      if (!fitsOnPile(card, target)) return null;
      return {
        ...state,
        foundations: raiseFoundation(state.foundations, move.suit, -1),
        tableau: setPile(state.tableau, move.to, { down: target.down, up: [...target.up, card] }),
      };
    }
  }
}

export function applyMove(state: KlondikeState, move: Move): KlondikeState {
  const next = tryMove(state, move);
  if (!next) throw new Error(`Illegal Klondike move: ${encodeMove(move)}`);
  return next;
}

/** Every legal move in a fixed order, so callers that pick by position stay deterministic. */
export function legalMoves(state: KlondikeState): Move[] {
  const candidates: Move[] = [{ kind: "draw" }, { kind: "recycle" }, { kind: "waste-to-foundation" }];
  for (let to = 0; to < TABLEAU_PILES; to += 1) candidates.push({ kind: "waste-to-tableau", to });
  for (let from = 0; from < TABLEAU_PILES; from += 1) {
    candidates.push({ kind: "tableau-to-foundation", from });
    const size = state.tableau[from]?.up.length ?? 0;
    for (let to = 0; to < TABLEAU_PILES; to += 1)
      for (let count = 1; count <= size; count += 1) candidates.push({ kind: "tableau-to-tableau", from, to, count });
  }
  for (let suit = 0; suit < 4; suit += 1)
    for (let to = 0; to < TABLEAU_PILES; to += 1) candidates.push({ kind: "foundation-to-tableau", suit, to });
  return candidates.filter((move) => tryMove(state, move) !== null);
}

export const foundationCount = (state: KlondikeState): number =>
  state.foundations.reduce((sum, count) => sum + count, 0);

export const isWon = (state: KlondikeState): boolean => foundationCount(state) === DECK_SIZE;

export function encodeMove(move: Move): string {
  switch (move.kind) {
    case "draw": return "D";
    case "recycle": return "R";
    case "waste-to-foundation": return "WF";
    case "waste-to-tableau": return `WT${move.to}`;
    case "tableau-to-foundation": return `TF${move.from}`;
    case "tableau-to-tableau": return `TT${move.from}.${move.to}.${move.count}`;
    case "foundation-to-tableau": return `FT${move.suit}.${move.to}`;
  }
}

export function decodeMove(code: string): Move | null {
  if (code === "D") return { kind: "draw" };
  if (code === "R") return { kind: "recycle" };
  if (code === "WF") return { kind: "waste-to-foundation" };
  let match = /^WT(\d)$/.exec(code);
  if (match) return { kind: "waste-to-tableau", to: Number(match[1]) };
  match = /^TF(\d)$/.exec(code);
  if (match) return { kind: "tableau-to-foundation", from: Number(match[1]) };
  match = /^TT(\d)\.(\d)\.(\d{1,2})$/.exec(code);
  if (match) return { kind: "tableau-to-tableau", from: Number(match[1]), to: Number(match[2]), count: Number(match[3]) };
  match = /^FT(\d)\.(\d)$/.exec(code);
  if (match) return { kind: "foundation-to-tableau", suit: Number(match[1]), to: Number(match[2]) };
  return null;
}

/** Rebuild a state from its seed and move log. Throws on an unknown or illegal entry. */
export function replay(seed: string, log: readonly string[]): KlondikeState {
  let state = deal(seed);
  for (const code of log) {
    const move = decodeMove(code);
    if (!move) throw new Error(`Unreadable move in log: ${code}`);
    state = applyMove(state, move);
  }
  return state;
}

/** A plain text image of the state, for equality checks. Not a tamper-evident digest. */
export function fingerprint(state: KlondikeState): string {
  const piles = state.tableau.map((pile) => `${pile.down.join(",")}/${pile.up.join(",")}`).join(";");
  return `${state.stock.join(",")}|${state.waste.join(",")}|${state.foundations.join(",")}|${piles}`;
}
