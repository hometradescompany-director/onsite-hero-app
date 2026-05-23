// Types for the "Improve quote wording" assistant tool.
// Each section is a discrete chunk of text we ask the AI to rewrite while
// preserving scope and pricing meaning.

export type QuoteSectionKey = "included" | "conditions" | "warranty";

export type QuoteSections = Record<QuoteSectionKey, string>;

export interface ImproveQuoteWordingInput {
  /** Optional context the AI may use (read-only, never rewritten). */
  context?: {
    quoteNumber?: string;
    category?: string;
    customerName?: string;
    lineItems?: { description: string; qty: number; price: number }[];
    total?: number;
  };
  /** The original text sections to rewrite. */
  sections: QuoteSections;
}

export interface ImproveQuoteWordingResult {
  sections: QuoteSections;
}

export const SECTION_LABELS: Record<QuoteSectionKey, string> = {
  included: "What's included",
  conditions: "Conditions",
  warranty: "Warranty & limits",
};
