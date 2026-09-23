// Council/v0 — the seat layer.
//
// Seat identity is separate from provider, model and transport. A name at the
// table is a name, never a capability. Where this repository contains no
// explicit binding for a name, the binding stays a typed absence: Atlas does
// not guess which vendor or model a seat name means.

import { ev } from "@/modules/holonarchy/subjects";
import { k, u } from "@/modules/software/types";

import type {
  CouncilSeat,
  CouncilSeatId,
  SeatAuthority,
  SeatBindingState,
  SeatStatus,
} from "./types";

const p = (source: string, confidence: "declared" | "observed" = "observed") => ({
  source,
  confidence,
});

/** Identical for every seat, by construction. There is no per-seat override. */
const NO_AUTHORITY: SeatAuthority = {
  grantsAuthority: false,
  withheld: [
    "Repository writes, branches, commits, pushes or pull requests",
    "Deployment, publication or infrastructure change",
    "Security actions of any kind, including Diamond probes",
    "Data mutation in any Atlas registry, table or event stream",
    "Impersonation of any human, steward or decision actor",
    "Spending authority beyond the existing Cloud budget controls",
    "Promotion, activation or reinterpretation of any deferred seed",
  ],
};

const UNBOUND_PROVIDER = {
  provider: u<string>(
    "never-existed",
    "Which vendor and model does this seat name bind to? No record in this repository states it.",
  ),
  model: u<string>("never-existed", "No model id is bound to this seat name."),
  transport: u<string>("never-existed", "No transport exists for this seat."),
} as const;

export const COUNCIL_SEATS: readonly CouncilSeat[] = [
  {
    id: "gemini",
    label: "Gemini",
    character: "Google Gemini, reached through the Lovable AI Gateway chat path.",
    binding: {
      provider: k("Lovable AI Gateway", p("src/lib/ai-gateway.server.ts")),
      model: k("google/gemini-3-flash-preview", p("src/routes/api/chat.ts")),
      transport: k(
        "POST https://ai.gateway.lovable.dev/v1/chat/completions",
        p("src/modules/trade-assistant/tools/improve-quote-wording/server.functions.ts"),
      ),
    },
    capabilities: ["respond_text"],
    requiredEnvNames: ["LOVABLE_API_KEY"],
    evidence: [
      ev(
        "e.council.gemini.gateway",
        "src/modules/trade-assistant/tools/improve-quote-wording/server.functions.ts",
        "An existing server function already calls this gateway model with this key.",
      ),
      ev("e.council.gemini.chat", "src/routes/api/chat.ts", "Same model used by the companions chat route."),
    ],
    authority: NO_AUTHORITY,
    notes:
      "The only seat with a real transport in this repository. Bounded by an explicit output ceiling and request timeout; no tools, no function calling.",
  },
  {
    id: "sol",
    label: "Sol",
    character: "Named advisory identity declared by the steward; Atlas has no callable provider, model or transport binding for it yet.",
    binding: { ...UNBOUND_PROVIDER },
    capabilities: ["respond_text"],
    requiredEnvNames: [],
    evidence: [
      ev(
        "e.council.sol.steward",
        "docs/integration/model-commons-rivendell-2026-09-17.md",
        "The steward declared Sol as a named Council-tier resident while explicitly leaving runtime binding unresolved.",
        "declared",
      ),
    ],
    authority: NO_AUTHORITY,
    notes:
      "Identity only. A future provider/model/transport binding requires separate evidence and does not follow from the name.",
  },
  {
    id: "astra",
    label: "Astra",
    character: "Named seat. No vendor or model binding is recorded in this repository.",
    binding: { ...UNBOUND_PROVIDER },
    capabilities: ["respond_text"],
    requiredEnvNames: [],
    evidence: [],
    authority: NO_AUTHORITY,
    notes: "The name was declared by the steward. Atlas does not infer what it means.",
  },
  {
    id: "sam",
    label: "Sam",
    character: "Named Lovable agent identity declared by the steward, kept separate from the Lovable platform and model gateway.",
    binding: { ...UNBOUND_PROVIDER },
    capabilities: ["respond_text"],
    requiredEnvNames: [],
    evidence: [
      ev(
        "e.council.sam.steward",
        "docs/integration/model-commons-rivendell-2026-09-17.md",
        "The steward declared Sam as the named Lovable agent identity to preserve naming continuity; no Atlas-callable transport is asserted.",
        "declared",
      ),
    ],
    authority: NO_AUTHORITY,
    notes:
      "Named identity only. The Lovable AI Gateway is a separate router, and the Lovable build-agent transport remains absent from Atlas.",
  },
  {
    id: "codex",
    label: "Codex",
    character: "OpenAI Codex, recorded in Atlas as a contributing agent identity.",
    binding: {
      provider: u<string>(
        "not-yet-declared",
        "Atlas records Codex as a contributor, not as a callable provider. Which endpoint would Atlas call?",
      ),
      model: u<string>("not-yet-declared"),
      transport: u<string>(
        "never-existed",
        "No OpenAI or Codex transport exists in this repository.",
      ),
    },
    capabilities: ["respond_text"],
    requiredEnvNames: [],
    evidence: [
      ev(
        "e.council.codex.agent",
        "src/modules/software/registry.ts",
        "Agent record 'agent.copilot' is named 'GitHub Copilot / Codex' — an identity record, not a transport.",
        "declared",
      ),
      ev(
        "e.council.codex.history",
        "mem/changes/ACR-2026-0001-baseline.json",
        "Codex authored past contributions; authority began only at human merge.",
        "declared",
      ),
    ],
    authority: NO_AUTHORITY,
    notes:
      "Identity evidenced, transport absent. Codex has contributed to this repository through pull requests reviewed by a human — that is not a runtime Atlas can call.",
  },
  {
    id: "copilot",
    label: "Copilot",
    character: "GitHub Copilot coding agent, recorded in Atlas as a contributing agent identity.",
    binding: {
      provider: u<string>(
        "not-yet-declared",
        "Atlas holds a read-only GitHub connection, not a Copilot invocation transport. Which endpoint would Atlas call?",
      ),
      model: u<string>("not-yet-declared"),
      transport: u<string>("never-existed", "No Copilot invocation transport exists in this repository."),
    },
    capabilities: ["respond_text"],
    requiredEnvNames: [],
    evidence: [
      ev(
        "e.council.copilot.agent",
        "src/modules/software/registry.ts",
        "Agent record 'agent.copilot' exists with declared influence claims.",
        "declared",
      ),
      ev(
        "e.council.copilot.runs",
        "mem/funny-pages/redundancy-tally.md",
        "Observed Copilot cloud-agent runs against Diamond, performed on GitHub, not from Atlas.",
        "declared",
      ),
    ],
    authority: NO_AUTHORITY,
    notes:
      "Copilot acts on GitHub, initiated there. Atlas's GitHub connection is read-only and is not evidence that Atlas can convene Copilot.",
  },
  {
    id: "luna",
    label: "Luna",
    character: "Named seat. No vendor or model binding is recorded in this repository.",
    binding: { ...UNBOUND_PROVIDER },
    capabilities: ["respond_text"],
    requiredEnvNames: [],
    evidence: [],
    authority: NO_AUTHORITY,
    notes: "The name was declared by the steward. Atlas does not infer what it means.",
  },
  {
    id: "terra",
    label: "Terra",
    character: "Named seat. No vendor or model binding is recorded in this repository.",
    binding: { ...UNBOUND_PROVIDER },
    capabilities: ["respond_text"],
    requiredEnvNames: [],
    evidence: [],
    authority: NO_AUTHORITY,
    notes: "The name was declared by the steward. Atlas does not infer what it means.",
  },
  {
    id: "victor",
    label: "Victor",
    character: "Named seat. No vendor or model binding is recorded in this repository.",
    binding: { ...UNBOUND_PROVIDER },
    capabilities: ["respond_text"],
    requiredEnvNames: [],
    evidence: [],
    authority: NO_AUTHORITY,
    notes: "The name was declared by the steward. Atlas does not infer what it means.",
  },
  {
    id: "lovable",
    label: "Lovable Platform",
    character: "The Lovable build-agent/platform identity, distinct from the named Sam seat and from the Lovable AI Gateway.",
    binding: {
      provider: u<string>(
        "not-yet-declared",
        "Atlas can call the Lovable AI Gateway (a model router). It has no authenticated transport to the Lovable build agent itself. Which endpoint would that be?",
      ),
      model: u<string>("not-yet-declared"),
      transport: u<string>("never-existed", "No Atlas→Lovable-agent transport exists in this repository."),
    },
    capabilities: ["respond_text"],
    requiredEnvNames: [],
    evidence: [
      ev(
        "e.council.lovable.gateway-distinction",
        "src/lib/ai-gateway.server.ts",
        "LOVABLE_API_KEY authenticates the model gateway only. Routing models is not convening the build agent.",
      ),
    ],
    authority: NO_AUTHORITY,
    notes:
      "Deliberately NOT marked connected. That an external session can drive Lovable is not evidence that the Atlas application can.",
  },
];

export function getSeat(id: string): CouncilSeat | undefined {
  return COUNCIL_SEATS.find((s) => s.id === id);
}

/**
 * Resolve a seat's binding state from configuration PRESENCE only.
 *
 * `env` maps variable NAME → present. No value is passed, read or returned.
 */
export function resolveSeatStatus(
  seat: CouncilSeat,
  env: Record<string, boolean>,
): SeatStatus {
  const bound =
    seat.binding.provider.kind === "known" &&
    seat.binding.model.kind === "known" &&
    seat.binding.transport.kind === "known";

  if (!bound) {
    const blockers = [
      seat.binding.provider.kind === "unknown"
        ? "no provider is bound to this seat name"
        : "no model is bound to this seat name",
      "a human must declare the binding before this seat can speak",
    ];
    return { seat, state: "declared", blockers };
  }

  const missing = seat.requiredEnvNames.filter((n) => !env[n]);
  if (missing.length > 0) {
    return {
      seat,
      state: "unavailable",
      blockers: missing.map((n) => `missing configuration: ${n}`),
    };
  }
  return { seat, state: "connected", blockers: [] };
}

export function resolveCouncil(
  env: Record<string, boolean>,
  seats: readonly CouncilSeat[] = COUNCIL_SEATS,
): SeatStatus[] {
  return seats.map((s) => resolveSeatStatus(s, env));
}

/** Only a connected seat may emit a reply. Used by the adapter AND the tests. */
export function seatMaySpeak(state: SeatBindingState): boolean {
  return state === "connected";
}

export const COUNCIL_INVARIANTS: readonly string[] = [
  "Seat identity is separate from provider, model and transport.",
  "A seat that is not `connected` can never emit a reply.",
  "No seat, and no combination of seats, grants authority over Atlas, the repository or any external system.",
  "The council is advisory. It produces opinions, never decisions and never actions.",
  "A provider failure is recorded as a failure. Partial results are preserved and consensus is never synthesised.",
  "Fan-out context is bounded and inspectable before it is sent. There is no shared hidden memory.",
  "Configuration is referenced by name only; no secret value enters the module, its transcript or its UI.",
];

export interface CouncilViolation {
  code: "SEAT_GRANTS_AUTHORITY" | "SEAT_CLAIMS_UNEVIDENCED_BINDING" | "DUPLICATE_SEAT_ID";
  seatId: string;
  detail: string;
}

/** Structural self-check. Zero findings is the asserted state. */
export function councilViolations(
  seats: readonly CouncilSeat[] = COUNCIL_SEATS,
): CouncilViolation[] {
  const out: CouncilViolation[] = [];
  const seen = new Set<CouncilSeatId>();
  for (const seat of seats) {
    if (seen.has(seat.id)) {
      out.push({ code: "DUPLICATE_SEAT_ID", seatId: seat.id, detail: "Seat id declared twice." });
    }
    seen.add(seat.id);

    if (seat.authority.grantsAuthority !== false) {
      out.push({
        code: "SEAT_GRANTS_AUTHORITY",
        seatId: seat.id,
        detail: "A council seat may never carry an authority grant.",
      });
    }
    if (seat.binding.transport.kind === "known" && seat.evidence.length === 0) {
      out.push({
        code: "SEAT_CLAIMS_UNEVIDENCED_BINDING",
        seatId: seat.id,
        detail: "A transport is claimed with no evidence reference.",
      });
    }
  }
  return out;
}
