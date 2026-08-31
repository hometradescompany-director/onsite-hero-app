// Bounded image interpreter — interface + strict schema validation (pure).
//
// The model returns a CLAIM ABOUT VISIBLE EVIDENCE, never truth. Confidence
// never elevates standing: the ceiling stays `derived`.

import type { SelfAspect } from "../types";
import type { InterpretationUsage } from "./types";

export const INTERPRETER_DEFAULT_MODEL = "gemini-2.5-flash";

export const INTERPRETER_SYSTEM_INSTRUCTION = [
  "You describe only what is literally visible in a single screenshot supplied as evidence.",
  "Return minimal observable facts useful for reconstructing a software project's own history:",
  "visible product, module, feature, action, test, commit or message identifiers;",
  "any explicitly displayed status; any visible date or time; and one short neutral summary.",
  "Hard rules: no chain-of-thought; no speculation; no causal attribution that is not displayed;",
  "no profiling of people; never reproduce secrets, tokens, account numbers or private message bodies.",
  "If a field is not visible, omit it or return null. Never guess a date.",
].join(" ");

/** Strict response schema. Anything else is rejected as invalid. */
export const INTERPRETATION_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "identifiers", "visibleStatus", "visibleTimestamp", "confidence"],
  properties: {
    summary: { type: "string", maxLength: 400 },
    identifiers: { type: "array", items: { type: "string", maxLength: 120 }, maxItems: 20 },
    visibleStatus: { type: ["string", "null"], maxLength: 120 },
    visibleTimestamp: { type: ["string", "null"], maxLength: 40 },
    confidence: { type: "number", minimum: 0, maximum: 1 },
  },
};

export interface RawInterpretation {
  summary: string;
  identifiers: string[];
  visibleStatus: string | null;
  visibleTimestamp: string | null;
  confidence: number;
}

export interface InterpretationRequest {
  bytes: Uint8Array;
  mimeType: string;
  /** Only ever set from a verified custody entry. */
  custodyObjectPath: string;
  model?: string;
  aspectHint?: SelfAspect;
}

export type InterpretationResult =
  | { ok: true; value: RawInterpretation; usage: InterpretationUsage }
  | { ok: false; reason: "model_not_configured" | "invalid_interpretation"; detail: string };

export interface ImageInterpreter {
  readonly interpreterKey: string;
  interpret(req: InterpretationRequest): Promise<InterpretationResult>;
}

const SPECULATIVE = /\b(?:probably|likely|maybe|perhaps|seems|appears to be|might have|i think|because)\b/i;

/** Pure validation of untrusted model output against the strict schema. */
export function validateInterpretation(value: unknown): InterpretationResult {
  const fail = (detail: string): InterpretationResult => ({
    ok: false,
    reason: "invalid_interpretation",
    detail,
  });
  if (typeof value !== "object" || value === null) return fail("not an object");
  const v = value as Record<string, unknown>;

  const allowed = new Set(Object.keys(INTERPRETATION_SCHEMA["properties"] as object));
  for (const k of Object.keys(v)) if (!allowed.has(k)) return fail(`unexpected field '${k}'`);

  if (typeof v["summary"] !== "string" || !v["summary"].trim()) return fail("summary missing");
  if ((v["summary"] as string).length > 400) return fail("summary too long");
  if (SPECULATIVE.test(v["summary"] as string)) return fail("speculative language in summary");

  if (!Array.isArray(v["identifiers"]) || v["identifiers"].some((i) => typeof i !== "string")) {
    return fail("identifiers must be a string array");
  }
  if ((v["identifiers"] as string[]).length > 20) return fail("too many identifiers");

  const status = v["visibleStatus"];
  if (status !== null && typeof status !== "string") return fail("visibleStatus invalid");
  const ts = v["visibleTimestamp"];
  if (ts !== null && typeof ts !== "string") return fail("visibleTimestamp invalid");
  if (typeof ts === "string" && Number.isNaN(Date.parse(ts))) return fail("visibleTimestamp unparseable");

  const conf = v["confidence"];
  if (typeof conf !== "number" || conf < 0 || conf > 1) return fail("confidence out of range");

  return {
    ok: true,
    value: {
      summary: (v["summary"] as string).trim(),
      identifiers: v["identifiers"] as string[],
      visibleStatus: (status as string | null) ?? null,
      visibleTimestamp: (ts as string | null) ?? null,
      confidence: conf,
    },
    // Usage is supplied by the adapter, never by the model payload.
    usage: { model: "unknown", actual: false, inputTokens: 0, outputTokens: 0, estimatedCostAud: 0 },
  };
}
