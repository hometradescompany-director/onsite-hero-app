// Atlas Cloud — Vertex AI adapter. SERVER ONLY.
//
// Satisfies ModelProvider. Never called directly by UI: callers go through the
// server functions that enforce budget, purpose and approval first.

import { cloudError, classifyGoogleFailure } from "../../errors";
import { redactedExcerpt } from "../../redaction";
import { accessToken, projectId, region } from "./auth.server";
import type {
  EmbeddingRequest, EmbeddingResponse, ModelProvider, ModelUsage,
  StructuredModelRequest, StructuredModelResponse,
} from "../types";
import { isAllowedModel } from "../types";
import { enforceModelCall, noteSpend } from "../../lib/enforcement.server";


const SERVICE = "vertex_ai";

/** Pessimistic AUD per 1k tokens. Deliberately above list price. */
const RATES: Record<string, { input: number; output: number }> = {
  "gemini-2.5-flash": { input: 0.0002, output: 0.0008 },
  "gemini-2.5-pro": { input: 0.0025, output: 0.010 },
  "text-embedding-004": { input: 0.0002, output: 0 },
};

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.5); // pessimistic: ~3.5 chars/token
}

export function estimateVertexCostAud(model: string, inputTokens: number, outputTokens: number): number {
  const rate = RATES[model] ?? { input: 0.0025, output: 0.01 };
  return (inputTokens / 1000) * rate.input + (outputTokens / 1000) * rate.output;
}

function endpoint(model: string, verb: string): string {
  const p = projectId();
  const r = region();
  return `https://${r}-aiplatform.googleapis.com/v1/projects/${p}/locations/${r}/publishers/google/models/${model}:${verb}`;
}

async function callVertex(url: string, body: unknown, timeoutMs: number): Promise<unknown> {
  const token = await accessToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text();
      throw cloudError(classifyGoogleFailure(res.status, text), "response", SERVICE, {
        httpStatus: res.status,
        providerMessage: redactedExcerpt(text),
      });
    }
    return await res.json();
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") {
      throw cloudError("timeout", "request", SERVICE, { providerMessage: `Aborted after ${timeoutMs}ms` });
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

export const vertexProvider: ModelProvider = {
  providerKey: "google_cloud",

  async generateStructured<T>(req: StructuredModelRequest): Promise<StructuredModelResponse<T>> {
    if (!isAllowedModel(req.model)) {
      throw cloudError("permission_denied", "policy", SERVICE, {
        providerMessage: `Model '${req.model}' is not on the Atlas allow-list`,
      });
    }

    const inputTokens = estimateTokens(req.systemInstruction + req.userContent);
    const worstCase = estimateVertexCostAud(req.model, inputTokens, req.maxOutputTokens);
    if (worstCase > req.costCeilingAud) {
      throw cloudError("cost_ceiling_exceeded", "policy", SERVICE, {
        providerMessage: `Worst-case ${worstCase.toFixed(4)} AUD exceeds the ceiling of ${req.costCeilingAud.toFixed(4)} AUD`,
      });
    }

    // Runtime governance: the live budget settings decide, not the caller.
    await enforceModelCall({
      service: "vertex_ai",
      model: req.model,
      estimatedAud: worstCase,
      ...(req.approvedByHuman !== undefined ? { approvedByHuman: req.approvedByHuman } : {}),
    });


    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: req.systemInstruction }] },
      contents: [
        {
          role: "user",
          parts: [
            ...(req.inlineData ?? []).map((d) => ({
              inlineData: { mimeType: d.mimeType, data: d.dataBase64 },
            })),
            { text: req.userContent },
          ],
        },
      ],
      generationConfig: {
        temperature: req.temperature,
        maxOutputTokens: req.maxOutputTokens,
        ...(req.responseSchema
          ? { responseMimeType: "application/json", responseSchema: req.responseSchema }
          : {}),
      },
    };

    const started = Date.now();
    let json: GeminiResponse | null = null;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= req.retry.attempts; attempt += 1) {
      try {
        json = (await callVertex(endpoint(req.model, "generateContent"), body, req.timeoutMs)) as GeminiResponse;
        lastError = null;
        break;
      } catch (e) {
        lastError = e;
        const retryable = typeof e === "object" && e !== null && "detail" in e
          ? Boolean((e as { detail?: { retryable?: boolean } }).detail?.retryable)
          : false;
        if (!retryable || attempt === req.retry.attempts) break;
        await new Promise((r) => setTimeout(r, req.retry.backoffMs * (attempt + 1)));
      }
    }
    if (lastError) throw lastError;

    const latencyMs = Date.now() - started;
    const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    const outputTokens = json?.usageMetadata?.candidatesTokenCount ?? estimateTokens(text);
    const promptTokens = json?.usageMetadata?.promptTokenCount ?? inputTokens;

    const usage: ModelUsage = {
      provider: "google_cloud",
      model: req.model,
      inputTokensEstimated: promptTokens,
      outputTokens,
      estimatedCostAud: estimateVertexCostAud(req.model, promptTokens, outputTokens),
      latencyMs,
      success: text.length > 0,
    };

    if (!text) {
      throw cloudError("invalid_model_response", "response", SERVICE, {
        providerMessage: "The model returned no text",
      });
    }

    let parsed: T | null = null;
    if (req.responseSchema) {
      try {
        parsed = JSON.parse(text) as T;
      } catch {
        throw cloudError("invalid_structured_json", "response", SERVICE, {
          providerMessage: `Structured output did not parse as JSON (${text.length} chars)`,
        });
      }
    }

    noteSpend(usage.estimatedCostAud);
    return { text, parsed, usage };

  },

  async generateEmbeddings(req: EmbeddingRequest): Promise<EmbeddingResponse> {
    if (!isAllowedModel(req.model)) {
      throw cloudError("permission_denied", "policy", SERVICE, {
        providerMessage: `Model '${req.model}' is not on the Atlas allow-list`,
      });
    }
    const inputTokens = req.inputs.reduce((n, s) => n + estimateTokens(s), 0);
    const cost = estimateVertexCostAud(req.model, inputTokens, 0);
    if (cost > req.costCeilingAud) {
      throw cloudError("cost_ceiling_exceeded", "policy", SERVICE, {
        providerMessage: `Estimated ${cost.toFixed(4)} AUD exceeds the ceiling of ${req.costCeilingAud.toFixed(4)} AUD`,
      });
    }
    await enforceModelCall({
      service: "vertex_ai",
      model: req.model,
      estimatedAud: cost,
      ...(req.approvedByHuman !== undefined ? { approvedByHuman: req.approvedByHuman } : {}),
    });
    const started = Date.now();

    const json = (await callVertex(
      endpoint(req.model, "predict"),
      { instances: req.inputs.map((content) => ({ content })) },
      req.timeoutMs,
    )) as { predictions?: { embeddings?: { values?: number[] } }[] };

    const vectors = (json.predictions ?? []).map((p) => p.embeddings?.values ?? []);
    noteSpend(cost);
    return {

      vectors,
      usage: {
        provider: "google_cloud",
        model: req.model,
        inputTokensEstimated: inputTokens,
        outputTokens: 0,
        estimatedCostAud: cost,
        latencyMs: Date.now() - started,
        success: vectors.length === req.inputs.length,
      },
    };
  },

  async healthCheck() {
    const started = Date.now();
    try {
      const token = await accessToken();
      const url = `https://${region()}-aiplatform.googleapis.com/v1/projects/${projectId()}/locations/${region()}/publishers/google/models`;
      const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
      const latencyMs = Date.now() - started;
      if (!res.ok) {
        const code = classifyGoogleFailure(res.status, await res.text());
        return { ok: false, latencyMs, detail: code };
      }
      return { ok: true, latencyMs, detail: "reachable" };
    } catch (e) {
      const detail = typeof e === "object" && e !== null && "detail" in e
        ? String((e as { detail: { code: string } }).detail.code)
        : "unknown";
      return { ok: false, latencyMs: Date.now() - started, detail };
    }
  },
};
