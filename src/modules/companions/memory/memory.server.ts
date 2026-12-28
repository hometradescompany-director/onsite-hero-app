import { generateText } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { UIMessage } from "ai";

import type { Database } from "@/integrations/supabase/types";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { personaBySlug } from "@/modules/companions/registry/personas";

export const FACT_CATEGORIES = [
  "identity",
  "goal",
  "project",
  "constraint",
  "preference",
  "decision",
] as const;

export type UserFact = {
  category: string;
  fact: string;
  recorded_by: string | null;
};

/** Where in Atlas the conversation is happening (job / property / customer). */
export type ThreadContext = { kind: string; id: string } | null;

type Client = SupabaseClient<Database>;

export function messageText(message: UIMessage): string {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("")
    .trim();
}

/** Every fact the hall has ever written down about this person. */
export async function loadUserFacts(supabase: Client, userId: string): Promise<UserFact[]> {
  const { data, error } = await supabase
    .from("user_facts")
    .select("category, fact, recorded_by")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(120);

  if (error) {
    console.error("[companions] loadUserFacts", error.message);
    return [];
  }
  return data ?? [];
}

/**
 * The shared memory block injected into every companion's system prompt.
 * Mnemosyne keeps it; the others merely read it.
 */
export function renderMemoryBlock(facts: UserFact[]): string {
  if (facts.length === 0) {
    return `
SHARED MEMORY (kept by Mnemosyne, readable by every portrait):
The hall knows nothing about this person yet. Learn their name and their work early,
and do not pretend to remember what you have not been told.`.trim();
  }

  const lines = facts.map((f) => {
    const keeper = f.recorded_by && personaBySlug[f.recorded_by]?.name;
    return `- [${f.category}] ${f.fact}${keeper ? ` (recorded by ${keeper})` : ""}`;
  });

  return `
SHARED MEMORY (kept by Mnemosyne, readable by every portrait):
${lines.join("\n")}

Use this as things you already know. Do not re-ask what is written above, and do not
recite the list back at the person. If another portrait recorded something, you may
credit them by name. If something here is contradicted, trust the person and say so.`.trim();
}

/** Atlas context rendered for the prompt, so advice lands on the right subject. */
export function renderContextBlock(context: ThreadContext): string {
  if (!context) return "";
  return `
ATLAS CONTEXT:
This conversation was opened from a ${context.kind} in Atlas (reference ${context.id}).
Keep your questions and advice about that subject unless the person moves on.`.trim();
}

/** Finds this person's thread with a companion in this context, or opens one. */
export async function ensureThread(
  supabase: Client,
  userId: string,
  personaSlug: string,
  context: ThreadContext = null,
): Promise<string | null> {
  const contextKind = context?.kind ?? "";
  const contextId = context?.id ?? "";

  const { data: existing, error: findError } = await supabase
    .from("persona_threads")
    .select("id")
    .eq("user_id", userId)
    .eq("persona_slug", personaSlug)
    .eq("context_kind", contextKind)
    .eq("context_id", contextId)
    .order("last_spoke_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (findError) {
    console.error("[companions] ensureThread find", findError.message);
    return null;
  }
  if (existing?.id) {
    await supabase
      .from("persona_threads")
      .update({ last_spoke_at: new Date().toISOString() })
      .eq("id", existing.id);
    return existing.id;
  }

  const { data: created, error: createError } = await supabase
    .from("persona_threads")
    .insert({
      user_id: userId,
      persona_slug: personaSlug,
      context_kind: contextKind,
      context_id: contextId,
      title: personaBySlug[personaSlug]?.name ?? personaSlug,
    })
    .select("id")
    .single();

  if (createError) {
    console.error("[companions] ensureThread create", createError.message);
    return null;
  }
  return created.id;
}

export async function loadThreadMessages(
  supabase: Client,
  userId: string,
  threadId: string,
  strict = false,
): Promise<UIMessage[]> {
  const { data, error } = await supabase
    .from("persona_messages")
    .select("id, role, parts, client_message_id")
    .eq("user_id", userId)
    .eq("thread_id", threadId)
    // Newest 200, then restored to chronological order so long threads keep recent turns.
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    if (strict) throw new Error("Conversation history is unavailable");
    console.error("[companions] loadThreadMessages", error.message);
    return [];
  }

  const rows = [...(data ?? [])].reverse();
  return rows.map((row) => ({
    id: row.client_message_id || row.id,
    role: row.role === "user" ? "user" : "assistant",
    parts: (row.parts as UIMessage["parts"]) ?? [],
  })) as UIMessage[];
}

/** Writes any message not already stored under its client id. */
export async function saveMessages(
  supabase: Client,
  userId: string,
  threadId: string,
  messages: UIMessage[],
  strict = false,
): Promise<void> {
  if (messages.length === 0) return;

  const ids = [
    ...new Set(messages.map((m) => m.id).filter((id) => typeof id === "string" && id.trim().length > 0)),
  ];
  if (ids.length === 0) return;
  const { data: known, error: lookupError } = await supabase
    .from("persona_messages")
    .select("client_message_id")
    .eq("thread_id", threadId)
    .eq("user_id", userId)
    .in("client_message_id", ids);

  if (lookupError) {
    if (strict) throw new Error("Conversation could not be saved");
    console.error("[companions] saveMessages lookup", lookupError.message);
    return;
  }

  const seen = new Set((known ?? []).map((row) => row.client_message_id));
  const batchTime = Date.now();
  const rows = messages
    .filter((m) => {
      if (typeof m.id !== "string" || !m.id.trim() || seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    })
    .map((m, index, batch) => ({
      thread_id: threadId,
      user_id: userId,
      role: m.role,
      parts: (m.parts ?? []) as unknown as NonNullable<
        Database["public"]["Tables"]["persona_messages"]["Insert"]["parts"]
      >,
      client_message_id: m.id,
      // A batch INSERT otherwise gives every turn the same timestamp; latest-first
      // reads must still recover the original user/assistant order.
      created_at: new Date(batchTime - batch.length + index).toISOString(),
    }));

  if (rows.length === 0) return;

  const { error } = await supabase.from("persona_messages").insert(rows);
  if (error && strict) throw new Error("Conversation could not be saved");
  if (error) console.error("[companions] saveMessages", error.message);
}

/** Read-only discovery; never opens or touches a thread while browsing history. */
export async function listWorkspaceThreads(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from("persona_threads")
    .select("id, persona_slug, context_id, title, last_spoke_at")
    .eq("user_id", userId)
    .eq("context_kind", "native-crud")
    .order("last_spoke_at", { ascending: false })
    .limit(100);
  if (error) throw new Error("Saved conversations are unavailable");
  return (data ?? []).filter((row) => Boolean(row.context_id && personaBySlug[row.persona_slug]));
}

/** Resolve the thread under the caller before reading any message or resuming its context. */
export async function loadWorkspaceHistory(supabase: Client, userId: string, threadId: string) {
  const { data: thread, error } = await supabase
    .from("persona_threads")
    .select("id")
    .eq("id", threadId)
    .eq("user_id", userId)
    .eq("context_kind", "native-crud")
    .maybeSingle();
  if (error || !thread) throw new Error("Conversation is unavailable");
  return loadThreadMessages(supabase, userId, thread.id, true);
}

type ExtractedFact = { category: string; fact: string };

/**
 * Mnemosyne's job, run quietly after every exchange: read the last turn and
 * write down only durable facts, skipping anything the hall already knows.
 */
export async function recordFactsFromExchange(params: {
  supabase: Client;
  userId: string;
  personaSlug: string;
  existing: UserFact[];
  userText: string;
  assistantText: string;
  apiKey: string;
}): Promise<void> {
  const { supabase, userId, personaSlug, existing, userText, assistantText, apiKey } = params;
  if (userText.trim().length < 8) return;

  const known = existing.map((f) => `- ${f.fact}`).join("\n") || "(nothing yet)";
  const gateway = createLovableAiGatewayProvider(apiKey);

  let raw = "";
  try {
    const result = await generateText({
      model: gateway("google/gemini-3-flash-preview"),
      system: `You are Mnemosyne, keeper of memory for a hall of portraits.
Extract only durable facts about the PERSON from the exchange: their name, role, projects,
goals, constraints, stated preferences, and decisions they have made.
Never record questions, pleasantries, speculation, or anything the portrait said about itself.
Never repeat something already known. Each fact is one short third-person sentence.
Categories allowed: ${FACT_CATEGORIES.join(", ")}.
Reply with JSON only: {"facts":[{"category":"goal","fact":"..."}]}. Empty array if nothing durable.`,
      prompt: `Already known:\n${known}\n\nPerson said:\n${userText}\n\nPortrait replied:\n${assistantText}`,
    });
    raw = result.text;
  } catch (error) {
    console.error("[companions] fact extraction failed", error);
    return;
  }

  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return;

  let parsed: { facts?: ExtractedFact[] };
  try {
    parsed = JSON.parse(match[0]) as { facts?: ExtractedFact[] };
  } catch {
    return;
  }

  const knownNormalised = new Set(existing.map((f) => f.fact.trim().toLowerCase()));
  const rows = (parsed.facts ?? [])
    .filter((f) => typeof f?.fact === "string" && f.fact.trim().length > 3)
    .filter((f) => !knownNormalised.has(f.fact.trim().toLowerCase()))
    .slice(0, 5)
    .map((f) => ({
      user_id: userId,
      category: FACT_CATEGORIES.includes(f.category as (typeof FACT_CATEGORIES)[number])
        ? f.category
        : "identity",
      fact: f.fact.trim().slice(0, 400),
      recorded_by: personaSlug,
    }));

  if (rows.length === 0) return;

  const { error } = await supabase.from("user_facts").insert(rows);
  if (error) console.error("[companions] recordFacts", error.message);
}
