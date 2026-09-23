// Model Commons / "Rivendell" — a declarative home for model and agent identities.
//
// This is NOT a second council, scheduler, router, provider registry, authority
// layer or runtime. It is a residence-and-binding view over Council/v0 seats.
// The Council remains the advisory conversation surface; the Commons answers
// a different question: who has a named place here, what can we evidence about
// their binding, and what is still absent?

import { COUNCIL_SEATS, resolveCouncil } from "./seats";
import type { CouncilSeatId, SeatBindingState } from "./types";

export const MODEL_COMMONS_NAME = "Model Commons" as const;
export const MODEL_COMMONS_METAPHOR = "Rivendell" as const;
export const MODEL_COMMONS_VERSION = "v0" as const;

export type ResidenceClass = "council-tier" | "specialist" | "platform" | "unclassified";

export interface ModelResidence {
  seatId: CouncilSeatId;
  residenceClass: ResidenceClass;
  /** Human-legible provenance note. Never interpreted as authority. */
  continuityNote: string;
}

/**
 * Residence class is descriptive topology only. It is not a priority order,
 * capability rank, permissions lattice or routing preference.
 */
export const MODEL_RESIDENCES: readonly ModelResidence[] = [
  {
    seatId: "gemini",
    residenceClass: "council-tier",
    continuityNote: "Existing live model seat; currently the only evidenced Atlas-callable model transport.",
  },
  {
    seatId: "sol",
    residenceClass: "council-tier",
    continuityNote: "Named continuity identity; callable binding intentionally unresolved.",
  },
  {
    seatId: "astra",
    residenceClass: "council-tier",
    continuityNote: "Named continuity identity; callable binding intentionally unresolved.",
  },
  {
    seatId: "sam",
    residenceClass: "council-tier",
    continuityNote: "Named Lovable agent identity; separate from Lovable platform and gateway.",
  },
  { seatId: "codex", residenceClass: "specialist", continuityNote: "Recorded contributor identity; no Atlas-side invocation transport." },
  { seatId: "copilot", residenceClass: "specialist", continuityNote: "Recorded GitHub-side agent identity; no Atlas-side invocation transport." },
  { seatId: "luna", residenceClass: "unclassified", continuityNote: "Named seat; role remains open." },
  { seatId: "terra", residenceClass: "unclassified", continuityNote: "Named seat; role remains open." },
  { seatId: "victor", residenceClass: "unclassified", continuityNote: "Named seat; role remains open." },
  { seatId: "lovable", residenceClass: "platform", continuityNote: "Lovable platform/build-agent identity, distinct from Sam and the AI gateway." },
];

export interface ModelCommonsEntry {
  seatId: CouncilSeatId;
  label: string;
  residenceClass: ResidenceClass;
  state: SeatBindingState;
  providerKnown: boolean;
  modelKnown: boolean;
  transportKnown: boolean;
  blockers: readonly string[];
  continuityNote: string;
}

export function modelCommonsSnapshot(env: Record<string, boolean>): ModelCommonsEntry[] {
  const statuses = new Map(resolveCouncil(env).map((status) => [status.seat.id, status]));
  return MODEL_RESIDENCES.map((residence) => {
    const status = statuses.get(residence.seatId);
    const seat = COUNCIL_SEATS.find((candidate) => candidate.id === residence.seatId);
    if (!status || !seat) throw new Error(`Model Commons residence references missing seat: ${residence.seatId}`);
    return {
      seatId: seat.id,
      label: seat.label,
      residenceClass: residence.residenceClass,
      state: status.state,
      providerKnown: seat.binding.provider.kind === "known",
      modelKnown: seat.binding.model.kind === "known",
      transportKnown: seat.binding.transport.kind === "known",
      blockers: status.blockers,
      continuityNote: residence.continuityNote,
    };
  });
}

export interface ModelCommonsViolation {
  code: "DUPLICATE_RESIDENCE" | "MISSING_COUNCIL_SEAT" | "RESIDENCE_SET_MISMATCH";
  detail: string;
}

export function modelCommonsViolations(): ModelCommonsViolation[] {
  const out: ModelCommonsViolation[] = [];
  const residenceIds = MODEL_RESIDENCES.map((entry) => entry.seatId);
  const unique = new Set<CouncilSeatId>();
  for (const id of residenceIds) {
    if (unique.has(id)) out.push({ code: "DUPLICATE_RESIDENCE", detail: `Seat ${id} has more than one residence.` });
    unique.add(id);
    if (!COUNCIL_SEATS.some((seat) => seat.id === id)) {
      out.push({ code: "MISSING_COUNCIL_SEAT", detail: `Residence ${id} has no Council seat.` });
    }
  }
  const councilIds = new Set(COUNCIL_SEATS.map((seat) => seat.id));
  if (councilIds.size !== unique.size || [...councilIds].some((id) => !unique.has(id))) {
    out.push({ code: "RESIDENCE_SET_MISMATCH", detail: "Every Council seat must have exactly one Model Commons residence." });
  }
  return out;
}

export const MODEL_COMMONS_INVARIANTS: readonly string[] = [
  "The Model Commons is a home/address layer, not a second Council or second provider registry.",
  "Residence class never grants authority, routing priority, capability rank or spending rights.",
  "Named identity remains independent from provider, model and transport binding.",
  "Unknown transports stay typed-absent; no vendor or endpoint is guessed from a seat name.",
  "A future adapter binds into an existing seat; it does not create a duplicate identity for the same resident.",
  "The Commons can scale to many provider/model adapters without requiring every model to become a Council seat.",
];
