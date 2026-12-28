import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

import { createOpenAI } from "@ai-sdk/openai";

import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import {
  CHAT_MAX_OUTPUT_TOKENS,
  sanitizeProviderError,
  selectChatProvider,
  shouldExtractFacts,
} from "@/modules/companions/chat/provider-select.server";
import { resolveSecret } from "@/modules/secrets/resolver.server";
import {
  ensureThread,
  loadThreadMessages,
  loadUserFacts,
  messageText,
  recordFactsFromExchange,
  renderContextBlock,
  renderMemoryBlock,
  saveMessages,
} from "@/modules/companions/memory/memory.server";
import { loadEntityBySlug } from "@/modules/companions/registry/entity-register.server";
import { personaBySlug } from "@/modules/companions/registry/personas";
import { alwaysAvailablePersona } from "@/modules/companions/registry/alice";
import { getRequestUser } from "@/lib/supabase-auth.server";

type ChatRequestBody = {
  messages?: unknown;
  personaSlug?: unknown;
  context?: unknown;
  workspace?: unknown;
  modelId?: unknown;
};

function readContext(value: unknown): { kind: string; id: string } | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as { kind?: unknown; id?: unknown };
  if (typeof candidate.kind !== "string" || typeof candidate.id !== "string") return null;
  // These two values are written into the companion's instructions, so only
  // plain reference characters pass: no spaces, line breaks or sentences.
  if (!/^[A-Za-z0-9_.:-]{1,40}$/.test(candidate.kind)) return null;
  if (!/^[A-Za-z0-9_.:\/-]{1,80}$/.test(candidate.id)) return null;
  return { kind: candidate.kind, id: candidate.id };
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await getRequestUser(request);
        const workspaceHeader = request.headers.get("X-Atlas-Workspace") === "native-crud";
        if (!auth) {
          // Model calls are metered; only signed-in people may start them.
          return new Response(workspaceHeader ? "Sign in to use Native CRUD" : "Sign in to chat", { status: 401 });
        }
        const body = (await request.json()) as ChatRequestBody;
        const messages = body.messages;
        const slug = typeof body.personaSlug === "string" ? body.personaSlug : "";
        const atlasContext = readContext(body.context);
        const workspace =
          workspaceHeader ||
          body.workspace === "native-crud" ||
          atlasContext?.kind === "native-crud";
        if (workspace) {
          if (!auth) return new Response("Sign in to use Native CRUD", { status: 401 });
          const { data: staff, error: roleError } = await auth.supabase.rpc("is_staff", {
            _user_id: auth.userId,
          });
          if (roleError || staff !== true) {
            return new Response("Staff access is required for Native CRUD", { status: 403 });
          }
        }

        // The register is the source of truth; the bundled cast is the fallback.
        const entry = slug ? await loadEntityBySlug(slug) : null;
        const persona = entry
          ? { slug: entry.slug, systemPrompt: entry.system_prompt }
          : personaBySlug[slug] ?? alwaysAvailablePersona(slug);

        if (!Array.isArray(messages) || !persona) {
          return new Response("Messages and a known companion are required", { status: 400 });
        }

        const key = process.env["LOVABLE_API_KEY"];
        const { resolveModelChoice } = await import("@/modules/native-crud/models");
        const choice = workspace ? resolveModelChoice(body.modelId) : { provider: "auto" as const };
        if (choice.provider === "invalid") {
          return new Response("Unknown model", { status: 400 });
        }
        const provider = await selectChatProvider({
          only: choice.provider === "auto" ? undefined : choice.provider,
          resolveOpenAi: async () => {
            const r = await resolveSecret("OPENAI_API_KEY");
            return { value: r.value, state: r.receipt.state };
          },
          lovableKey: key,
          model: choice.provider === "openai" ? choice.model : process.env["OPENAI_CHAT_MODEL"],
          gatewayModel: choice.provider === "gateway" ? choice.model : undefined,
        });
        if (provider.kind === "unavailable") {
          return new Response(provider.reason, { status: 503 });
        }

        const facts = await loadUserFacts(auth.supabase, auth.userId);
        const threadId = await ensureThread(auth.supabase, auth.userId, persona.slug, atlasContext);
        if (!threadId) {
          return new Response("Conversation storage is unavailable", { status: 503 });
        }
        // Assistant turns come only from stored history; the caller contributes new user turns.
        let stored: UIMessage[];
        try {
          stored = await loadThreadMessages(auth.supabase, auth.userId, threadId, workspace);
        } catch {
          if (workspace) {
            return new Response("Conversation history is unavailable", { status: 503 });
          }
          throw new Error("Conversation history is unavailable");
        }
        const storedIds = new Set(stored.map((m) => m.id));
        const fresh = (messages as UIMessage[])
          .filter((m) => {
            if (
              !m ||
              typeof m !== "object" ||
              m.role !== "user" ||
              !Array.isArray(m.parts) ||
              typeof m.id !== "string" ||
              !m.id.trim() ||
              storedIds.has(m.id)
            ) return false;
            storedIds.add(m.id);
            return true;
          })
          .slice(-4);
        if (fresh.length === 0) {
          return new Response("A new message is required", { status: 400 });
        }
        const uiMessages: UIMessage[] = [...stored, ...fresh];

        // Every new turn crosses the canonical message envelope before any model
        // sees it. A turn that is not admitted is not delivered.
        const {
          admitCompanionMessage,
          attestCompanionAccepted,
          attestCompanionOutcome,
        } = await import("@/modules/companions/chat/envelope.server");
        const { loadSpineMessageStore } = await import("@/modules/gateway/lib/message-ledger.server");
        const messageStore = await loadSpineMessageStore(auth.userId);
        const admitted: { envelope: import("@/contracts/message-envelope/v1").MessageEnvelopeV1; clientMessageId: string }[] = [];
        try {
          for (const message of fresh) {
            const nowMs = Date.now();
            const admission = await admitCompanionMessage({
              store: messageStore,
              userId: auth.userId,
              personaSlug: persona.slug,
              threadId,
              clientMessageId: message.id,
              nowMs,
              attemptId: crypto.randomUUID(),
            });
            if (!admission.admitted) {
              return new Response("This message was not admitted", { status: 403 });
            }
            await attestCompanionAccepted(messageStore, admission.envelope, threadId, nowMs);
            admitted.push({ envelope: admission.envelope, clientMessageId: admission.clientMessageId });
          }
        } catch {
          return new Response("Message admission is unavailable", { status: 503 });
        }

        const contextBlock = renderContextBlock(atlasContext);
        const system = auth
          ? [persona.systemPrompt, renderMemoryBlock(facts), contextBlock]
              .filter(Boolean)
              .join("\n\n")
          : [
              persona.systemPrompt,
              "This person is not signed in, so the hall cannot keep what they say. If it matters, mention once that signing in lets Mnemosyne remember.",
              contextBlock,
            ]
              .filter(Boolean)
              .join("\n\n");

        const modelMessages = await convertToModelMessages(uiMessages);
        const result =
          provider.kind === "openai"
            ? streamText({
                model: createOpenAI({ apiKey: provider.apiKey }).responses(provider.model),
                system,
                messages: modelMessages,
                maxOutputTokens: CHAT_MAX_OUTPUT_TOKENS,
                abortSignal: request.signal,
                providerOptions: { openai: { store: false, reasoningEffort: "low" } },
              })
            : streamText({
                model: createLovableAiGatewayProvider(provider.apiKey)(provider.model),
                system,
                messages: modelMessages,
              });

        return result.toUIMessageStreamResponse({
          originalMessages: uiMessages,
          generateMessageId: () => crypto.randomUUID(),
          onError: (error) => sanitizeProviderError(error),
          onFinish: async ({ responseMessage, isAborted }) => {
            if (
              !auth ||
              !threadId ||
              isAborted ||
              !responseMessage ||
              responseMessage.role !== "assistant" ||
              typeof responseMessage.id !== "string" ||
              !responseMessage.id.trim()
            ) return;
            // Persist this exchange, never replay stored history as new messages.
            await saveMessages(auth.supabase, auth.userId, threadId, [...fresh, responseMessage], true);

            // Receipts are evidence, not a dependency of the reply: a failed
            // attestation leaves that receipt absent rather than guessed.
            for (const item of admitted) {
              try {
                await attestCompanionOutcome({
                  store: messageStore,
                  supabase: auth.supabase,
                  userId: auth.userId,
                  threadId,
                  envelope: item.envelope,
                  clientMessageId: item.clientMessageId,
                  nowMs: Date.now(),
                });
              } catch {
                // Absent stays absent.
              }
            }

            const lastUser = fresh.at(-1);
            const lastAssistant = responseMessage;
            if (!lastUser || !lastAssistant) return;
            // Memory extraction stays on the Lovable gateway credential; never the OpenAI key.
            if (!key || !shouldExtractFacts({ signedIn: true, lovableKey: key })) return;

            await recordFactsFromExchange({
              supabase: auth.supabase,
              userId: auth.userId,
              personaSlug: persona.slug,
              existing: facts,
              userText: messageText(lastUser),
              assistantText: messageText(lastAssistant),
              apiKey: key,
            });
          },
        });
      },
    },
  },
});
