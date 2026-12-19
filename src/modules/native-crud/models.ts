/** Client-safe model choices for Native CRUD. The server re-checks every id. */
export interface WorkspaceModel { id: string; label: string; provider: "openai" | "gateway" | "auto" }

export const WORKSPACE_MODELS: readonly WorkspaceModel[] = [
  { id: "auto", label: "Server default", provider: "auto" },
  { id: "openai:gpt-6.1-sol", label: "OpenAI · GPT-6.1 Sol (owner key)", provider: "openai" },
  { id: "openai:gpt-5.6-sol", label: "OpenAI · GPT-5.6 Sol (owner key)", provider: "openai" },
  { id: "gateway:google/gemini-3-flash-preview", label: "Lovable AI · Gemini 3 Flash", provider: "gateway" },
  { id: "gateway:google/gemini-3.8-flash", label: "Lovable AI · Gemini 3.8 Flash", provider: "gateway" },
  { id: "gateway:openai/gpt-6-astra", label: "Lovable AI · GPT-6 Astra", provider: "gateway" },
];

export type ResolvedModelChoice =
  | { provider: "auto" }
  | { provider: "openai" | "gateway"; model: string }
  | { provider: "invalid" };

export function resolveModelChoice(id: unknown): ResolvedModelChoice {
  if (id === undefined || id === null || id === "auto") return { provider: "auto" };
  const entry = WORKSPACE_MODELS.find((m) => m.id === id);
  if (!entry || entry.provider === "auto") return { provider: "invalid" };
  return { provider: entry.provider, model: entry.id.slice(entry.id.indexOf(":") + 1) };
}
