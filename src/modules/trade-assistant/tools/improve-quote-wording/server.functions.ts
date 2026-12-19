// Server function for "Improve quote wording".
// Calls the Lovable AI Gateway with structured tool-calling so the response
// is guaranteed to come back as the three named sections.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  IMPROVE_QUOTE_SYSTEM_PROMPT,
  IMPROVE_QUOTE_TOOL_SCHEMA,
  buildImproveQuoteUserMessage,
} from "./prompt";
import { normaliseSections } from "./helpers";
import type { ImproveQuoteWordingInput, ImproveQuoteWordingResult } from "./types";

export const improveQuoteWording = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: ImproveQuoteWordingInput) => {
    if (!data || typeof data !== "object") throw new Error("Invalid input");
    if (!data.sections || typeof data.sections !== "object") {
      throw new Error("sections required");
    }
    return data;
  })
  .handler(async ({ data, context }): Promise<ImproveQuoteWordingResult> => {
    const { data: staff, error } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (error || staff !== true) throw new Error("Forbidden — staff access required.");

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI assistant is not configured (missing LOVABLE_API_KEY).");

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: IMPROVE_QUOTE_SYSTEM_PROMPT },
          { role: "user", content: buildImproveQuoteUserMessage(data) },
        ],
        tools: [IMPROVE_QUOTE_TOOL_SCHEMA],
        tool_choice: { type: "function", function: { name: "return_improved_sections" } },
      }),
    });

    if (res.status === 429) throw new Error("Assistant is rate-limited. Try again shortly.");
    if (res.status === 402) throw new Error("AI credits exhausted. Add credits in Workspace → Usage.");
    if (!res.ok) {
      const t = await res.text();
      console.error("Lovable AI error", res.status, t);
      throw new Error("Assistant request failed.");
    }

    const json = await res.json();
    const call = json?.choices?.[0]?.message?.tool_calls?.[0];
    const argsRaw = call?.function?.arguments;
    if (!argsRaw) throw new Error("Assistant returned no structured output.");
    let parsed: unknown;
    try {
      parsed = typeof argsRaw === "string" ? JSON.parse(argsRaw) : argsRaw;
    } catch {
      throw new Error("Assistant returned malformed JSON.");
    }
    return { sections: normaliseSections(parsed as Partial<ImproveQuoteWordingResult["sections"]>) };
  });
