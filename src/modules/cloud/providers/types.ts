// Atlas Cloud — provider-agnostic capability interfaces.
//
// Callers depend on these, never on a Google type. A future AWS/Azure/local
// adapter satisfies the same shapes and nothing above this line changes.

import type { CloudSpendAttribution } from "../types";

export interface StructuredModelRequest {
  model: string;
  systemInstruction: string;
  userContent: string;
  temperature: number;
  maxOutputTokens: number;
  /** JSON schema the response must satisfy. Omit for free text. */
  responseSchema?: Record<string, unknown>;
  /**
   * Minimal multimodal seam: inline evidence parts sent alongside the text.
   * Base64 is transport only — it is never persisted by callers.
   */
  inlineData?: { mimeType: string; dataBase64: string }[];
  attribution: CloudSpendAttribution;
  /** Hard AUD ceiling for this single request. */
  costCeilingAud: number;
  /** Set when a human has already approved this specific spend. */
  approvedByHuman?: boolean;
  timeoutMs: number;
  retry: { attempts: number; backoffMs: number };

}

export interface ModelUsage {
  provider: string;
  model: string;
  inputTokensEstimated: number;
  outputTokens: number;
  estimatedCostAud: number;
  latencyMs: number;
  success: boolean;
}

export interface StructuredModelResponse<T = unknown> {
  text: string;
  parsed: T | null;
  usage: ModelUsage;
}

export interface EmbeddingRequest {
  model: string;
  inputs: string[];
  attribution: CloudSpendAttribution;
  costCeilingAud: number;
  /** Set when a human has already approved this specific spend. */
  approvedByHuman?: boolean;
  timeoutMs: number;
}


export interface EmbeddingResponse {
  vectors: number[][];
  usage: ModelUsage;
}

export interface ModelProvider {
  readonly providerKey: string;
  generateStructured<T = unknown>(req: StructuredModelRequest): Promise<StructuredModelResponse<T>>;
  generateEmbeddings?(req: EmbeddingRequest): Promise<EmbeddingResponse>;
  healthCheck(): Promise<{ ok: boolean; latencyMs: number; detail: string }>;
}

export interface WarehouseQuery {
  sql: string;
  maxBytesBilled: number;
  dryRun?: boolean;
  timeoutMs: number;
  attribution: CloudSpendAttribution;
}

export interface WarehouseResult {
  rows: Record<string, unknown>[];
  bytesProcessed: number;
  estimatedCostAud: number;
  dryRun: boolean;
}

export interface WarehouseProvider {
  readonly providerKey: string;
  query(q: WarehouseQuery): Promise<WarehouseResult>;
  healthCheck(): Promise<{ ok: boolean; latencyMs: number; detail: string }>;
}

export interface ObjectStoreProvider {
  readonly providerKey: string;
  signedReadUrl(objectPath: string, expiresInSeconds: number): Promise<string>;
  healthCheck(): Promise<{ ok: boolean; latencyMs: number; detail: string }>;
}

/** Purposes Atlas is allowed to declare. Doctrine: no request without a purpose. */
export const MODEL_PURPOSES = [
  "generate_structured_text",
  "summarise_document",
  "extract_entities",
  "extract_events",
  "extract_relationships",
  "classify_evidence",
  "generate_embeddings",
  "health_check",
] as const;

export type ModelPurpose = (typeof MODEL_PURPOSES)[number];

export function isModelPurpose(v: string): v is ModelPurpose {
  return (MODEL_PURPOSES as readonly string[]).includes(v);
}

/** Server-side allow-list. The public frontend can never widen this. */
export const ALLOWED_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "text-embedding-004",
] as const;

export function isAllowedModel(model: string): boolean {
  return (ALLOWED_MODELS as readonly string[]).includes(model);
}
