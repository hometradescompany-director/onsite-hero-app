// Council/v0 — provider adapters. SERVER ONLY.
//
// One live path exists in this repository: the Lovable AI Gateway chat
// completion already used elsewhere in Atlas. Every other seat is refused
// before any network call is attempted.
//
// Configuration is read by NAME. No value is returned, logged or placed in a
// transcript.

import { COUNCIL_SEATS, resolveSeatStatus } from "./seats";
import type { CouncilSeat, CouncilSeatId, SeatStatus } from "./types";

/** Names only. Presence, never value. */
export function envPresence(seats: readonly CouncilSeat[] = COUNCIL_SEATS): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const seat of seats) {
    for (const name of seat.requiredEnvNames) out[name] = Boolean(process.env[name]);
  }
  return out;
}

export function currentSeatStatuses(): SeatStatus[] {
  const env = envPresence();
  return COUNCIL_SEATS.map((s) => resolveSeatStatus(s, env));
}

export interface SeatCallResult {
  outcome: "spoken" | "failed";
  text: string;
  evidence: string[];
  latencyMs: number;
}

/** Ceilings. The council is advisory; it is not a place to spend. */
export const MAX_OUTPUT_TOKENS = 700;
export const REQUEST_TIMEOUT_MS = 45_000;

const SYSTEM = [
  "You hold an advisory seat on an Atlas council.",
  "You are one voice among several; other seats answer the same question separately.",
  "You have no authority over Atlas, its repository, its data or any external system.",
  "You cannot take actions, only offer an opinion, a concern, or a question.",
  "Be concise and specific. Say plainly when you do not know.",
].join(" ");

async function callGateway(
  model: string,
  seatId: CouncilSeatId,
  prompt: string,
): Promise<SeatCallResult> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  const started = Date.now();
  if (!apiKey) {
    return {
      outcome: "failed",
      text: "",
      evidence: ["refused: missing configuration LOVABLE_API_KEY"],
      latencyMs: 0,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        max_tokens: MAX_OUTPUT_TOKENS,
        messages: [
          { role: "system", content: `${SYSTEM} Your seat name is "${seatId}".` },
          { role: "user", content: prompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const detail =
        res.status === 429
          ? "rate limited by the gateway"
          : res.status === 402
            ? "AI credits exhausted for this workspace"
            : res.status === 403
              ? "blocked by workspace policy"
              : `gateway responded ${res.status}`;
      return {
        outcome: "failed",
        text: "",
        evidence: [`gateway ${model}`, `failed: ${detail}`],
        latencyMs: Date.now() - started,
      };
    }

    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = json.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) {
      return {
        outcome: "failed",
        text: "",
        evidence: [`gateway ${model}`, "failed: empty completion"],
        latencyMs: Date.now() - started,
      };
    }
    return {
      outcome: "spoken",
      text,
      evidence: [`gateway ${model}`, "transport: /v1/chat/completions"],
      latencyMs: Date.now() - started,
    };
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError";
    return {
      outcome: "failed",
      text: "",
      evidence: [
        `gateway ${model}`,
        aborted ? `failed: timeout after ${REQUEST_TIMEOUT_MS}ms` : "failed: transport error",
      ],
      latencyMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Invoke one seat. Fail-closed: a seat that is not `connected` never reaches a
 * network call, and a failure is returned as a failure — never as a reply.
 */
export async function invokeSeat(status: SeatStatus, prompt: string): Promise<SeatCallResult> {
  if (status.state !== "connected") {
    return {
      outcome: "failed",
      text: "",
      evidence: [`refused before transport: seat is ${status.state}`, ...status.blockers],
      latencyMs: 0,
    };
  }
  const model = status.seat.binding.model;
  if (model.kind !== "known") {
    return {
      outcome: "failed",
      text: "",
      evidence: ["refused before transport: no model bound"],
      latencyMs: 0,
    };
  }
  return callGateway(model.value, status.seat.id, prompt);
}
