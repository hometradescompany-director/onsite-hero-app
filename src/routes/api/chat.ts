import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import {
  ensureThread,
  loadUserFacts,
  messageText,
  recordFactsFromExchange,
  renderContextBlock,
  renderMemoryBlock,
  saveMessages,
} from "@/modules/companions/memory/memory.server";
import { loadEntityBySlug } from "@/modules/companions/registry/entity-register.server";
import { personaBySlug } from "@/modules/companions/registry/personas";
import { getRequestUser } from "@/lib/supabase-auth.server";

type ChatRequestBody = { messages?: unknown; personaSlug?: unknown; context?: unknown };

function readContext(value: unknown): { kind: string; id: string } | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as { kind?: unknown; id?: unknown };
  if (typeof candidate.kind !== "string" || typeof candidate.id !== "string") return null;
  if (!candidate.kind || !candidate.id) return null;
  return { kind: candidate.kind.slice(0, 40), id: candidate.id.slice(0, 80) };
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json()) as ChatRequestBody;
        const messages = body.messages;
        const slug = typeof body.personaSlug === "string" ? body.personaSlug : "";
        const atlasContext = readContext(body.context);

        // The register is the source of truth; the bundled cast is the fallback.
        const entry = slug ? await loadEntityBySlug(slug) : null;
        const persona = entry
          ? { slug: entry.slug, systemPrompt: entry.system_prompt }
          : personaBySlug[slug];

        if (!Array.isArray(messages) || !persona) {
          return new Response("Messages and a known companion are required", { status: 400 });
        }

        const key = process.env["LOVABLE_API_KEY"];
        if (!key) {
          return new Response("Missing LOVABLE_API_KEY", { status: 500 });
        }

        const uiMessages = messages as UIMessage[];
        const auth = await getRequestUser(request);

        const facts = auth ? await loadUserFacts(auth.supabase, auth.userId) : [];
        const threadId = auth
          ? await ensureThread(auth.supabase, auth.userId, persona.slug, atlasContext)
          : null;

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

        const gateway = createLovableAiGatewayProvider(key);
        const result = streamText({
          model: gateway("google/gemini-3-flash-preview"),
          system,
          messages: await convertToModelMessages(uiMessages),
        });

        return result.toUIMessageStreamResponse({
          originalMessages: uiMessages,
          onFinish: async ({ messages: finalMessages }) => {
            if (!auth || !threadId) return;
            const all = finalMessages as UIMessage[];
            await saveMessages(auth.supabase, auth.userId, threadId, all);

            const lastUser = [...all].reverse().find((m) => m.role === "user");
            const lastAssistant = [...all].reverse().find((m) => m.role === "assistant");
            if (!lastUser || !lastAssistant) return;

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
