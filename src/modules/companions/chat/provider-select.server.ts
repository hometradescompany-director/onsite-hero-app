// Companion chat provider selection. SERVER ONLY.

export const DEFAULT_OPENAI_CHAT_MODEL = "gpt-6.1-sol";
export const GATEWAY_CHAT_MODEL = "google/gemini-3-flash-preview";
export const CHAT_MAX_OUTPUT_TOKENS = 4000;

export type ChatProvider =
  | { kind: "openai"; apiKey: string; model: string }
  | { kind: "gateway"; apiKey: string; model: string }
  | { kind: "unavailable"; reason: string };

export async function selectChatProvider(input: {
  resolveOpenAi: () => Promise<{ value: string | null; state: string }>;
  lovableKey: string | undefined;
  model: string | undefined;
  /** An explicit choice: never fall back to the other provider. */
  only?: "openai" | "gateway";
  gatewayModel?: string;
}): Promise<ChatProvider> {
  if (input.only === "gateway") {
    return input.lovableKey
      ? { kind: "gateway", apiKey: input.lovableKey, model: input.gatewayModel ?? GATEWAY_CHAT_MODEL }
      : { kind: "unavailable", reason: "Lovable AI is not configured." };
  }
  const openai = await input.resolveOpenAi();
  if (openai.value) {
    return { kind: "openai", apiKey: openai.value, model: input.model?.trim() || DEFAULT_OPENAI_CHAT_MODEL };
  }
  // A configured-but-failing OpenAI lookup is not "absent": never silently switch providers.
  if (openai.state === "permission_denied" || openai.state === "unavailable") {
    return { kind: "unavailable", reason: "The OpenAI key could not be read from Atlas's secret store." };
  }
  if (input.only === "openai") return { kind: "unavailable", reason: "The owner's OpenAI key is not set." };
  if (input.lovableKey) return { kind: "gateway", apiKey: input.lovableKey, model: GATEWAY_CHAT_MODEL };
  return { kind: "unavailable", reason: "No chat provider is configured." };
}

export function sanitizeProviderError(error: unknown): string {
  const status =
    (error as { statusCode?: number })?.statusCode ?? (error as { status?: number })?.status;
  if (status === 401 || status === 403)
    return "The chat provider rejected Atlas's credentials. An owner needs to check the OpenAI key.";
  if (status === 429) return "The chat provider is busy or over its limit. Please try again shortly.";
  if (status === 404) return "The configured chat model isn't available on this account.";
  return "The chat provider failed to answer. Please try again.";
}

export function shouldExtractFacts(input: { signedIn: boolean; lovableKey: string | undefined }): boolean {
  return input.signedIn && Boolean(input.lovableKey);
}
