// Council/v0 — declarative types.
//
// A Council is a bounded, advisory, multi-seat conversation surface. A SEAT is
// an identity at the table; it is deliberately NOT a provider, a model or a
// transport. A seat may exist with no binding at all, and an unbound seat can
// never speak.
//
// Nothing in this module grants authority. Membership of the council does not
// authorise repository writes, deployments, security actions, data mutation or
// impersonation of any human. That is an invariant, asserted structurally
// below and tested, not merely documented.

import type { EvidenceRef } from "@/modules/holonarchy/types";
import type { Field } from "@/modules/software/types";

export const COUNCIL_NAME = "Council" as const;
export const COUNCIL_VERSION = "v0" as const;
export const COUNCIL_CONTRACT = `${COUNCIL_NAME}/${COUNCIL_VERSION}` as const;

/** Declared seats. Adding a seat id here declares an identity, never a capability. */
export const COUNCIL_SEAT_IDS = [
  "gemini",
  "sol",
  "astra",
  "sam",
  "codex",
  "copilot",
  "luna",
  "terra",
  "victor",
  "lovable",
] as const;

export type CouncilSeatId = (typeof COUNCIL_SEAT_IDS)[number];

export function isCouncilSeatId(v: string): v is CouncilSeatId {
  return (COUNCIL_SEAT_IDS as readonly string[]).includes(v);
}

/**
 * Binding state of a seat.
 *
 * - `connected`   — a real, authenticated transport exists in THIS repository
 *                   and its configuration is present. Only these may speak.
 * - `declared`    — the seat identity exists; no provider/model binding is
 *                   recorded. It may never speak.
 * - `unavailable` — a binding is recorded but its configuration is absent, so
 *                   the call is refused before it is attempted.
 */
export type SeatBindingState = "connected" | "declared" | "unavailable";

/** The only capability Council/v0 recognises. There is no tool use, no action. */
export type SeatCapability = "respond_text";

/** Provider/model/transport, each independently typed-absent. */
export interface SeatProviderBinding {
  provider: Field<string>;
  model: Field<string>;
  transport: Field<string>;
}

/**
 * A structurally false authority grant. The literal `false` type means no
 * future edit can hand a seat authority without changing this type.
 */
export interface SeatAuthority {
  grantsAuthority: false;
  withheld: readonly string[];
}

export interface CouncilSeat {
  id: CouncilSeatId;
  label: string;
  /** One line on what this seat is understood to be. Never a capability claim. */
  character: string;
  binding: SeatProviderBinding;
  capabilities: readonly SeatCapability[];
  /**
   * Environment variable NAMES required by the transport. Names only — a value
   * never enters this module, its logs or its UI.
   */
  requiredEnvNames: readonly string[];
  evidence: readonly EvidenceRef[];
  authority: SeatAuthority;
  notes: string;
}

/** A seat plus its resolved, runtime binding state. */
export interface SeatStatus {
  seat: CouncilSeat;
  state: SeatBindingState;
  /** Exact, actionable reason a seat cannot speak. Empty when connected. */
  blockers: readonly string[];
}

export type TurnOutcome = "spoken" | "refused" | "failed";

export interface CouncilTurn {
  id: string;
  sessionId: string;
  /** 1-based. Round 2 is the optional response-to-transcript round. */
  round: number;
  /** Monotonic within a session. Ordering is preserved, never re-derived. */
  order: number;
  role: "steward" | "seat";
  /** `null` for the steward's own turns. */
  seatId: CouncilSeatId | null;
  parentTurnId: string | null;
  at: string;
  text: string;
  outcome: TurnOutcome;
  /** Binding state AT THE TIME of the turn, not at read time. */
  bindingAtTime: SeatBindingState;
  providerAtTime: Field<string>;
  modelAtTime: Field<string>;
  /** Receipts: adapter path, refusal code, gateway status — never a secret. */
  evidence: readonly string[];
  latencyMs?: number;
}

export interface CouncilSession {
  id: string;
  contract: typeof COUNCIL_CONTRACT;
  topic: string;
  createdAt: string;
  /** Seats invited to this session. Invitation is not permission to speak. */
  seatIds: readonly CouncilSeatId[];
  turns: readonly CouncilTurn[];
}

/** One inspectable block of the bounded fan-out sent to a seat. */
export interface FanOutBlock {
  label: string;
  text: string;
}

export interface FanOutContext {
  seatId: CouncilSeatId;
  round: number;
  blocks: readonly FanOutBlock[];
  totalChars: number;
  truncated: boolean;
  /** Hard character ceiling applied. */
  limitChars: number;
}
