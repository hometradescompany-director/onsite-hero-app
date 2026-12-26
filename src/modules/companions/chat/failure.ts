// What a person is told when a companion message does not go through.
// The reasons mirror the refusals in src/routes/api/chat.ts; anything the
// server did not name is reported as unknown rather than guessed at.

export type ChatFailureKind = "sign-in" | "provider" | "storage" | "admission" | "request" | "unknown";

export interface ChatFailure {
  readonly kind: ChatFailureKind;
  readonly title: string;
  readonly detail: string;
}

const PROVIDER_REASONS = [
  "Lovable AI is not configured.",
  "The OpenAI key could not be read from Atlas's secret store.",
  "The owner's OpenAI key is not set.",
  "No chat provider is configured.",
] as const;

export function describeChatFailure(raw: string | null | undefined): ChatFailure {
  const text = (raw ?? "").trim();
  if (text.startsWith("Sign in")) {
    return { kind: "sign-in", title: "You are not signed in", detail: "Sign in, then send your message again." };
  }
  const provider = PROVIDER_REASONS.find((reason) => text === reason);
  if (provider) {
    return { kind: "provider", title: "The reply service is not available", detail: provider };
  }
  if (text === "Conversation storage is unavailable" || text === "Conversation history is unavailable") {
    return {
      kind: "storage",
      title: "This conversation could not be saved",
      detail: `${text}. Your message was not sent.`,
    };
  }
  if (text === "Message admission is unavailable") {
    return {
      kind: "admission",
      title: "The message record is unavailable",
      detail: "Your message could not be recorded, so it was not sent.",
    };
  }
  if (text === "This message was not admitted") {
    return { kind: "admission", title: "This message was refused", detail: "It was not recorded or sent." };
  }
  if (text === "Messages and a known companion are required" || text === "A new message is required") {
    return { kind: "request", title: "The message could not be read", detail: text };
  }
  return {
    kind: "unknown",
    title: "No reply came back",
    detail: "The cause was not reported. Your message may not have been saved; try again in a moment.",
  };
}
