// Prompt logic for "Improve quote wording".
// Kept isolated so future assistant tools don't share prompt state.
import type { ImproveQuoteWordingInput } from "./types";

export const IMPROVE_QUOTE_SYSTEM_PROMPT = `You are a professional trade quoting assistant for a building & maintenance business.

Your job: rewrite the wording of quote sections so they are clear, professional, and customer-friendly.

STRICT RULES — never break these:
1. Preserve the scope of work exactly. Do not add, remove, or change any included/excluded item.
2. Preserve all pricing meaning. Do not invent prices, deposits, percentages, or warranty durations.
3. Preserve every concrete fact: brands, materials, durations, access requirements, exclusions.
4. Do NOT add new promises, guarantees, or warranty terms that were not in the original.
5. Keep the same overall length range (±25%). No marketing fluff.
6. Use plain professional Australian English. Short sentences. Active voice.
7. If a section is empty, return it as an empty string — do not fabricate content.

Return ONLY a JSON object via the provided tool. No prose.`;

export function buildImproveQuoteUserMessage(input: ImproveQuoteWordingInput): string {
  const { context, sections } = input;
  const ctxLines: string[] = [];
  if (context?.quoteNumber) ctxLines.push(`Quote: ${context.quoteNumber}`);
  if (context?.category) ctxLines.push(`Category: ${context.category}`);
  if (context?.customerName) ctxLines.push(`Customer: ${context.customerName}`);
  if (context?.lineItems?.length) {
    ctxLines.push("Line items (for context only — do not rewrite):");
    for (const li of context.lineItems) {
      ctxLines.push(`  - ${li.description} (${li.qty} × $${li.price})`);
    }
  }
  if (typeof context?.total === "number") ctxLines.push(`Total: $${context.total}`);

  return [
    ctxLines.length ? `CONTEXT:\n${ctxLines.join("\n")}` : null,
    "",
    "ORIGINAL SECTIONS (rewrite each, preserving meaning):",
    `--- included ---\n${sections.included || ""}`,
    `--- conditions ---\n${sections.conditions || ""}`,
    `--- warranty ---\n${sections.warranty || ""}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export const IMPROVE_QUOTE_TOOL_SCHEMA = {
  type: "function" as const,
  function: {
    name: "return_improved_sections",
    description: "Return the rewritten quote sections.",
    parameters: {
      type: "object",
      properties: {
        included: { type: "string" },
        conditions: { type: "string" },
        warranty: { type: "string" },
      },
      required: ["included", "conditions", "warranty"],
      additionalProperties: false,
    },
  },
};
