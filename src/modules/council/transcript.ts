// Council/v0 — sessions, turns and bounded fan-out. Pure, no I/O.
//
// The transcript is the record. It preserves who said what, under which
// binding, in which round, in which order, with the evidence for each turn.
// Nothing here calls a provider, and nothing here can invent a reply.

import { u } from "@/modules/software/types";

import { getSeat, seatMaySpeak } from "./seats";
import {
  COUNCIL_CONTRACT,
  type CouncilSeatId,
  type CouncilSession,
  type CouncilTurn,
  type FanOutBlock,
  type FanOutContext,
  type SeatBindingState,
  type SeatStatus,
} from "./types";

/** Hard ceiling on the context handed to any one seat, in characters. */
export const FANOUT_LIMIT_CHARS = 6_000;

export function createSession(input: {
  id: string;
  topic: string;
  seatIds: readonly CouncilSeatId[];
  createdAt: string;
}): CouncilSession {
  return {
    id: input.id,
    contract: COUNCIL_CONTRACT,
    topic: input.topic.trim(),
    createdAt: input.createdAt,
    seatIds: [...new Set(input.seatIds)],
    turns: [],
  };
}

function nextOrder(session: CouncilSession): number {
  return session.turns.length === 0
    ? 1
    : Math.max(...session.turns.map((t) => t.order)) + 1;
}

export function appendTurn(session: CouncilSession, turn: CouncilTurn): CouncilSession {
  return { ...session, turns: [...session.turns, turn] };
}

export function stewardTurn(
  session: CouncilSession,
  input: { id: string; round: number; text: string; at: string },
): CouncilTurn {
  return {
    id: input.id,
    sessionId: session.id,
    round: input.round,
    order: nextOrder(session),
    role: "steward",
    seatId: null,
    parentTurnId: null,
    at: input.at,
    text: input.text,
    outcome: "spoken",
    bindingAtTime: "connected",
    providerAtTime: u<string>("not-yet-declared", "The steward is a human, not a provider."),
    modelAtTime: u<string>("not-yet-declared"),
    evidence: ["human steward input"],
  };
}

export interface SeatTurnInput {
  id: string;
  round: number;
  seatId: CouncilSeatId;
  parentTurnId: string | null;
  at: string;
  status: SeatStatus;
  text: string;
  outcome: Exclude<import("./types").TurnOutcome, never>;
  evidence: readonly string[];
  latencyMs?: number;
}

/**
 * Build a seat turn.
 *
 * A seat that may not speak CANNOT produce a `spoken` turn: the outcome is
 * forced to `refused` and the text is replaced with the exact reason. This is
 * the structural guarantee that an unbound seat never emits a reply.
 */
export function seatTurn(session: CouncilSession, input: SeatTurnInput): CouncilTurn {
  const seat = getSeat(input.seatId);
  const state: SeatBindingState = input.status.state;
  const allowed = seatMaySpeak(state);

  const refused = !allowed;
  const text = refused
    ? `No reply. This seat is ${state}: ${input.status.blockers.join("; ") || "no binding recorded"}.`
    : input.text;

  return {
    id: input.id,
    sessionId: session.id,
    round: input.round,
    order: nextOrder(session),
    role: "seat",
    seatId: input.seatId,
    parentTurnId: input.parentTurnId,
    at: input.at,
    text,
    outcome: refused ? "refused" : input.outcome,
    bindingAtTime: state,
    providerAtTime: seat ? seat.binding.provider : u<string>("cannot-locate"),
    modelAtTime: seat ? seat.binding.model : u<string>("cannot-locate"),
    evidence: refused ? ["refused before transport: seat not connected"] : [...input.evidence],
    ...(input.latencyMs !== undefined && !refused ? { latencyMs: input.latencyMs } : {}),
  };
}

/** Turns in recorded order. Ordering is read from the record, never re-derived. */
export function orderedTurns(session: CouncilSession): CouncilTurn[] {
  return [...session.turns].sort((a, b) => a.order - b.order);
}

export function turnsForRound(session: CouncilSession, round: number): CouncilTurn[] {
  return orderedTurns(session).filter((t) => t.round === round);
}

export function turnsBySeat(session: CouncilSession): Map<CouncilSeatId, CouncilTurn[]> {
  const map = new Map<CouncilSeatId, CouncilTurn[]>();
  for (const t of orderedTurns(session)) {
    if (t.role !== "seat" || !t.seatId) continue;
    map.set(t.seatId, [...(map.get(t.seatId) ?? []), t]);
  }
  return map;
}

export interface RoundOutcome {
  round: number;
  spoken: number;
  refused: number;
  failed: number;
  /** Council/v0 never computes agreement. Stated structurally, and tested. */
  consensus: null;
}

export function roundOutcome(session: CouncilSession, round: number): RoundOutcome {
  const turns = turnsForRound(session, round).filter((t) => t.role === "seat");
  return {
    round,
    spoken: turns.filter((t) => t.outcome === "spoken").length,
    refused: turns.filter((t) => t.outcome === "refused").length,
    failed: turns.filter((t) => t.outcome === "failed").length,
    consensus: null,
  };
}

/**
 * The bounded context handed to one seat for one round.
 *
 * Everything a seat will see is a block in this list. There is no implicit
 * shared memory: round 2 sees round 1 only because round 1 appears here.
 */
export function buildFanOut(
  session: CouncilSession,
  seatId: CouncilSeatId,
  round: number,
  limitChars: number = FANOUT_LIMIT_CHARS,
): FanOutContext {
  const blocks: FanOutBlock[] = [
    { label: "Council topic", text: session.topic },
  ];

  const steward = orderedTurns(session).filter((t) => t.role === "steward");
  for (const t of steward) {
    blocks.push({ label: `Steward · round ${t.round}`, text: t.text });
  }

  if (round > 1) {
    for (const t of orderedTurns(session)) {
      if (t.role !== "seat" || t.round >= round) continue;
      if (t.outcome !== "spoken") continue;
      blocks.push({ label: `${t.seatId} · round ${t.round}`, text: t.text });
    }
  }

  let used = 0;
  let truncated = false;
  const kept: FanOutBlock[] = [];
  for (const b of blocks) {
    const cost = b.label.length + b.text.length + 2;
    if (used + cost > limitChars) {
      const room = limitChars - used - b.label.length - 2;
      if (room > 80) {
        kept.push({ label: b.label, text: `${b.text.slice(0, room)}…` });
        used = limitChars;
      }
      truncated = true;
      break;
    }
    kept.push(b);
    used += cost;
  }

  return { seatId, round, blocks: kept, totalChars: used, truncated, limitChars };
}

export function renderFanOut(ctx: FanOutContext): string {
  return ctx.blocks.map((b) => `## ${b.label}\n${b.text}`).join("\n\n");
}
