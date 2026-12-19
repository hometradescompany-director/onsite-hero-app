import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

/** Saved Native CRUD threads; the verified caller, never input, owns this projection. */
export const getWorkspaceThreads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (error || data !== true) throw new Error("Staff access is required");
    const { listWorkspaceThreads } = await import("./memory.server");
    return { threads: await listWorkspaceThreads(context.supabase, context.userId) };
  });

export const getWorkspaceHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ threadId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: staff, error } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (error || staff !== true) throw new Error("Staff access is required");
    const { loadWorkspaceHistory } = await import("./memory.server");
    const messages = await loadWorkspaceHistory(context.supabase, context.userId, data.threadId);
    return { messages: messages.map((message): StoredMessage => ({
      id: message.id,
      role: message.role === "user" ? "user" : "assistant",
      text: message.parts.map((part) => part.type === "text" ? part.text : "").join(""),
    })) };
  });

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
