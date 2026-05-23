// Pure helpers — no React, no network. Safe to unit test in isolation.
import type { QuoteSections, QuoteSectionKey } from "./types";

export const SECTION_KEYS: QuoteSectionKey[] = ["included", "conditions", "warranty"];

/** True if any improved section actually differs from the original. */
export function hasChanges(original: QuoteSections, improved: QuoteSections): boolean {
  return SECTION_KEYS.some((k) => (original[k] ?? "") !== (improved[k] ?? ""));
}

/** Combine all three sections into one copy-friendly string. */
export function sectionsToPlainText(s: QuoteSections): string {
  return [
    s.included && `What's included\n${s.included}`,
    s.conditions && `\n\nConditions\n${s.conditions}`,
    s.warranty && `\n\nWarranty & limits\n${s.warranty}`,
  ]
    .filter(Boolean)
    .join("");
}

/** Safe getter — coerces missing/null to empty string. */
export function normaliseSections(s: Partial<QuoteSections> | null | undefined): QuoteSections {
  return {
    included: s?.included ?? "",
    conditions: s?.conditions ?? "",
    warranty: s?.warranty ?? "",
  };
}
