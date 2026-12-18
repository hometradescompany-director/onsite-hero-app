// Yang: the text game kernel. A pure, seeded, integer-only reducer.
// It imports nothing on purpose: no sensor, storage, clock or network can reach it,
// so real observations can never change or reward the story.

export const TERM_DAYS = 30;
export const BASE_CAPACITY = 40;
export const START_COIN = 200;
export const START_DEBT = 500;
export const INTEREST_PERCENT = 4;

export const HALLS = [
  { name: "Dynamis", study: "Motion" },
  { name: "Harmonia", study: "Resonance" },
  { name: "Geometria", study: "Shape" },
  { name: "Episteme", study: "Doubt and knowing" },
  { name: "Potentia", study: "What could be" },
  { name: "Recursio", study: "Patterns within patterns" },
  { name: "Logos", study: "Expression" },
  { name: "Poiesis", study: "Making" },
  { name: "Kairos", study: "The right moment" },
] as const;

export const GOODS = [
  { name: "Lamp oil", base: 12 },
  { name: "Ink", base: 30 },
  { name: "Tuning forks", base: 70 },
  { name: "Lenses", base: 160 },
  { name: "Star charts", base: 380 },
  { name: "Clockwork", base: 900 },
] as const;

export const TECHNIQUES = ["Patient hands", "Second reading", "Steward's mark"] as const;

export const ENCOUNTERS = [
  { text: "A cartwright's wheel has split on the road.", options: ["Stop and help", "Walk on"] },
  { text: "A sudden storm catches you between halls.", options: ["Shelter and wait a day", "Push through"] },
  { text: "A toll keeper asks for a tenth of your coin.", options: ["Pay the toll", "Take the long path"] },
  { text: "A travelling scholar offers to trade notes.", options: ["Share what you know", "Decline politely"] },
  { text: "The Bursar's clerk finds you on the road.", options: ["Pay 100 toward the debt", "Not today"] },
  { text: "You find a satchel dropped in the grass.", options: ["Return it to its hall", "Keep what is inside"] },
] as const;

export type EndReason = "term_complete";

export interface GameState {
  v: 1;
  seed: number;
  day: number;
  hall: number;
  coin: number;
  debt: number;
  satchel: number[];
  techniques: number[];
  pending: number | null;
  ended: EndReason | null;
  note: string;
}

export type GameCommand =
  | { type: "buy"; good: number; quantity: number }
  | { type: "sell"; good: number; quantity: number }
  | { type: "travel"; to: number }
  | { type: "repay"; amount: number }
  | { type: "choose"; option: number };

export type Refusal =
  | "term_over"
  | "encounter_pending"
  | "no_encounter"
  | "bad_good"
  | "bad_quantity"
  | "bad_hall"
  | "bad_option"
  | "same_hall"
  | "not_enough_coin"
  | "satchel_full"
  | "not_held"
  | "no_debt";

export type Outcome = { ok: true; state: GameState } | { ok: false; reason: Refusal };

function mix(seed: number, ...keys: number[]): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (const k of keys) {
    h = Math.imul(h ^ (k >>> 0), 0x85ebca6b) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
  }
  return h >>> 0;
}

/** A whole number in [0, sides), fixed by the seed and the keys alone. */
function roll(seed: number, sides: number, ...keys: number[]): number {
  return mix(seed, ...keys) % sides;
}

function isIndex(value: number, length: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < length;
}

function isAmount(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

export function newGame(seed: number): GameState {
  const s = seed >>> 0;
  const hall = roll(s, HALLS.length, 5);
  return {
    v: 1,
    seed: s,
    day: 1,
    hall,
    coin: START_COIN,
    debt: START_DEBT,
    satchel: GOODS.map(() => 0),
    techniques: [],
    pending: null,
    ended: null,
    note: `Term begins at ${HALLS[hall]?.name}. You owe the Bursar ${START_DEBT}.`,
  };
}

export function capacity(state: GameState): number {
  return BASE_CAPACITY + 5 * state.techniques.length;
}

export function carried(state: GameState): number {
  return state.satchel.reduce((sum, n) => sum + n, 0);
}

export function netWorth(state: GameState): number {
  return state.coin - state.debt;
}

/** Today's price of a good at a hall: 50% to 200% of its base, with rare gluts and shortages. */
export function priceOf(state: GameState, good: number, hall: number = state.hall): number {
  const base = GOODS[good]?.base ?? 0;
  let price = Math.floor((base * (50 + roll(state.seed, 151, 1, state.day, hall, good))) / 100);
  const swing = roll(state.seed, 12, 2, state.day, hall, good);
  if (swing === 0) price *= 3;
  if (swing === 1) price = Math.floor(price / 3);
  return Math.max(1, price);
}

function learn(state: GameState, technique: number): GameState {
  if (state.techniques.includes(technique)) {
    return { ...state, coin: state.coin + 20, note: "You already know this. They press 20 coin on you in thanks." };
  }
  return {
    ...state,
    techniques: [...state.techniques, technique],
    note: `You learn ${TECHNIQUES[technique]}. Your satchel now holds 5 more.`,
  };
}

/** One day passes: the debt grows, and the term halts after its last day. */
function passDay(state: GameState): GameState {
  const debt = Math.floor((state.debt * (100 + INTEREST_PERCENT)) / 100);
  if (state.day >= TERM_DAYS) return { ...state, debt, pending: null, ended: "term_complete" };
  return { ...state, debt, day: state.day + 1 };
}

function resolve(state: GameState, encounter: number, option: number): GameState {
  const s: GameState = { ...state, pending: null };
  if (option === 1) {
    if (encounter === 1) {
      let most = 0;
      for (let g = 1; g < s.satchel.length; g++) if ((s.satchel[g] ?? 0) > (s.satchel[most] ?? 0)) most = g;
      const held = s.satchel[most] ?? 0;
      if (held === 0) return { ...s, note: "You arrive soaked, with nothing to lose." };
      const lost = Math.ceil(held / 2);
      const satchel = s.satchel.map((n, g) => (g === most ? n - lost : n));
      return { ...s, satchel, note: `The storm ruins ${lost} ${GOODS[most]?.name}.` };
    }
    if (encounter === 2) return { ...passDay(s), note: "The long path costs you a day." };
    if (encounter === 5) return { ...s, coin: s.coin + 60, note: "You keep 60 coin. Nobody saw." };
    return { ...s, note: "You carry on." };
  }
  if (encounter === 0) return learn(s, 0);
  if (encounter === 1) return { ...passDay(s), note: "You wait out the storm. A day passes." };
  if (encounter === 2) {
    const toll = Math.floor(s.coin / 10);
    return { ...s, coin: s.coin - toll, note: `You pay ${toll} coin and pass.` };
  }
  if (encounter === 3) return learn(s, 1);
  if (encounter === 4) {
    const paid = Math.min(100, s.coin, s.debt);
    return { ...s, coin: s.coin - paid, debt: s.debt - paid, note: paid > 0 ? `You hand over ${paid} coin.` : "You have nothing to give." };
  }
  return learn(s, 2);
}

/** Applies one command. A refusal returns the reason and leaves the state untouched. */
export function apply(state: GameState, command: GameCommand): Outcome {
  if (state.ended) return { ok: false, reason: "term_over" };
  if (command.type === "choose") {
    if (state.pending === null) return { ok: false, reason: "no_encounter" };
    if (command.option !== 0 && command.option !== 1) return { ok: false, reason: "bad_option" };
    return { ok: true, state: resolve(state, state.pending, command.option) };
  }
  if (state.pending !== null) return { ok: false, reason: "encounter_pending" };

  if (command.type === "buy" || command.type === "sell") {
    if (!isIndex(command.good, GOODS.length)) return { ok: false, reason: "bad_good" };
    if (!isAmount(command.quantity)) return { ok: false, reason: "bad_quantity" };
    const price = priceOf(state, command.good);
    const held = state.satchel[command.good] ?? 0;
    const name = GOODS[command.good]?.name;
    if (command.type === "buy") {
      if (command.quantity > capacity(state) - carried(state)) return { ok: false, reason: "satchel_full" };
      const cost = price * command.quantity;
      if (cost > state.coin) return { ok: false, reason: "not_enough_coin" };
      const satchel = state.satchel.map((n, g) => (g === command.good ? n + command.quantity : n));
      return { ok: true, state: { ...state, coin: state.coin - cost, satchel, note: `Bought ${command.quantity} ${name} for ${cost}.` } };
    }
    if (command.quantity > held) return { ok: false, reason: "not_held" };
    const earned = price * command.quantity;
    const satchel = state.satchel.map((n, g) => (g === command.good ? n - command.quantity : n));
    return { ok: true, state: { ...state, coin: state.coin + earned, satchel, note: `Sold ${command.quantity} ${name} for ${earned}.` } };
  }

  if (command.type === "repay") {
    if (state.debt === 0) return { ok: false, reason: "no_debt" };
    if (!isAmount(command.amount) || command.amount > state.debt) return { ok: false, reason: "bad_quantity" };
    if (command.amount > state.coin) return { ok: false, reason: "not_enough_coin" };
    const debt = state.debt - command.amount;
    return {
      ok: true,
      state: { ...state, coin: state.coin - command.amount, debt, note: debt === 0 ? "The debt is cleared." : `Repaid ${command.amount}.` },
    };
  }

  if (!isIndex(command.to, HALLS.length)) return { ok: false, reason: "bad_hall" };
  if (command.to === state.hall) return { ok: false, reason: "same_hall" };
  const moved = passDay({ ...state, hall: command.to });
  if (moved.ended) return { ok: true, state: { ...moved, note: "The term is over." } };
  const met = roll(moved.seed, 100, 3, moved.day, moved.hall) < 45;
  const pending = met ? roll(moved.seed, ENCOUNTERS.length, 4, moved.day, moved.hall) : null;
  return { ok: true, state: { ...moved, pending, note: `You reach ${HALLS[moved.hall]?.name}.` } };
}

/** Rebuilds a game from its seed and command log. The same inputs always give the same state. */
export function replay(seed: number, commands: readonly GameCommand[]): { state: GameState; refused: number } {
  let state = newGame(seed);
  let refused = 0;
  for (const command of commands) {
    const outcome = apply(state, command);
    if (outcome.ok) state = outcome.state;
    else refused += 1;
  }
  return { state, refused };
}

/** A short fingerprint of a state, for checking that two replays agree. */
export function stateHash(state: GameState): string {
  const text = JSON.stringify([
    state.v, state.seed, state.day, state.hall, state.coin, state.debt,
    state.satchel, state.techniques, state.pending, state.ended, state.note,
  ]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}
