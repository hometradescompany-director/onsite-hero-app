import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type StoredMessage = { id: string; role: "user" | "assistant"; text: string };

export type GalleryMemory = {
  facts: { category: string; fact: string; recorded_by: string | null }[];
};

/** Everything the hall has written down about the signed-in person. */
export const getGalleryMemory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<GalleryMemory> => {
    const { loadUserFacts } = await import("@/modules/companions/memory/memory.server");
    const facts = await loadUserFacts(context.supabase, context.userId);
    return { facts };
  });

/** The stored conversation with one companion, in one Atlas context. */
export const getPersonaHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { personaSlug: string; context?: { kind: string; id: string } | null }) => {
    if (!data || typeof data.personaSlug !== "string" || !data.personaSlug) {
      throw new Error("personaSlug is required");
    }
    return { personaSlug: data.personaSlug, context: data.context ?? null };
  })
  .handler(async ({ data, context }): Promise<{ messages: StoredMessage[] }> => {
    const { ensureThread, loadThreadMessages } = await import(
      "@/modules/companions/memory/memory.server"
    );
    const threadId = await ensureThread(
      context.supabase,
      context.userId,
      data.personaSlug,
      data.context,
    );
    if (!threadId) return { messages: [] };
    const messages = await loadThreadMessages(context.supabase, context.userId, threadId);
    return {
      messages: messages
        .map((message) => ({
          id: message.id,
          role: message.role === "user" ? ("user" as const) : ("assistant" as const),
          text: message.parts
            .map((part) => (part.type === "text" ? part.text : ""))
            .join("")
            .trim(),
        }))
        .filter((message) => message.text.length > 0),
    };
  });

/** Mnemosyne forgets on request. */
export const forgetAllFacts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("user_facts")
      .delete()
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
