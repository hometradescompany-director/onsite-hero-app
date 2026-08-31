// Vertex-backed image interpreter. SERVER ONLY.
//
// Reuses Atlas Cloud governance (allow-list, budget enforcement, spend notes)
// via the existing vertex provider rather than issuing ad hoc model HTTP calls.

import { vertexProvider } from "@/modules/cloud/providers/google/vertex.server";
import {
  INTERPRETER_DEFAULT_MODEL,
  INTERPRETER_SYSTEM_INSTRUCTION,
  INTERPRETATION_SCHEMA,
  validateInterpretation,
  type ImageInterpreter,
  type InterpretationRequest,
  type InterpretationResult,
} from "./interpreter";

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export const vertexImageInterpreter: ImageInterpreter = {
  interpreterKey: "google_vertex_image",

  async interpret(req: InterpretationRequest): Promise<InterpretationResult> {
    const model = req.model ?? INTERPRETER_DEFAULT_MODEL;
    try {
      const res = await vertexProvider.generateStructured<unknown>({
        model,
        systemInstruction: INTERPRETER_SYSTEM_INSTRUCTION,
        userContent:
          "Describe only the observable facts in the attached evidence image, per the schema.",
        inlineData: [{ mimeType: req.mimeType, dataBase64: toBase64(req.bytes) }],
        temperature: 0,
        maxOutputTokens: 512,
        responseSchema: INTERPRETATION_SCHEMA,
        attribution: {
          purpose: "classify_evidence",
          module: "self-provenance/historical-ingestion",
        } as never,
        costCeilingAud: 0.05,
        timeoutMs: 30_000,
        retry: { attempts: 1, backoffMs: 500 },
      });

      const validated = validateInterpretation(res.parsed);
      if (!validated.ok) return validated;
      return {
        ok: true,
        value: validated.value,
        usage: {
          model: res.usage.model,
          // Vertex reports usageMetadata; the provider falls back to estimates.
          actual: res.usage.inputTokensEstimated > 0,
          inputTokens: res.usage.inputTokensEstimated,
          outputTokens: res.usage.outputTokens,
          estimatedCostAud: res.usage.estimatedCostAud,
        },
      };
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      // Absent credentials/configuration is a typed unavailable state, never
      // fabricated output.
      return { ok: false, reason: "model_not_configured", detail };
    }
  },
};
