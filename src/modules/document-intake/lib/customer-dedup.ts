// Pure helpers for the last-chance customer lookup at commit time.
// Document text and reviewer overrides are untrusted, so they are never
// spliced into a filter expression: each term is passed as a single value.

/** Escape LIKE wildcards so the name is matched literally. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** "Contains the first word of the name" pattern, or null when there is none. */
export function customerNamePattern(name: string | null | undefined): string | null {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return first ? `%${escapeLike(first)}%` : null;
}

/** Trimmed email for an exact (case-insensitive) match, or null. */
export function customerEmailTerm(email: string | null | undefined): string | null {
  const trimmed = (email ?? "").trim();
  return trimmed ? escapeLike(trimmed) : null;
}

/** Literal "contains" pattern for one bound ilike value, or null when empty. */
export function containsPattern(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim().slice(0, 100);
  return trimmed ? `%${escapeLike(trimmed)}%` : null;
}

export type CustomerSuggestionTerm = {
  column: "name" | "email" | "phone" | "address";
  pattern: string;
};

/** One bound lookup per available signal for customer match suggestions. */
export function customerSuggestionTerms(input: {
  nameFirstWord?: string | null;
  email?: string | null;
  phoneKey?: string | null;
  addressLine1?: string | null;
}): CustomerSuggestionTerm[] {
  const out: CustomerSuggestionTerm[] = [];
  const add = (column: CustomerSuggestionTerm["column"], value: string | null | undefined, min: number) => {
    const v = (value ?? "").trim();
    const pattern = v.length >= min ? containsPattern(v) : null;
    if (pattern) out.push({ column, pattern });
  };
  add("name", input.nameFirstWord, 2);
  add("email", input.email, 1);
  add("phone", (input.phoneKey ?? "").length >= 6 ? (input.phoneKey ?? "").slice(-6) : null, 6);
  add("address", input.addressLine1, 4);
  return out;
}

/** Combine result lists, keeping the first row seen for each id. */
export function mergeById<T extends { id: string }>(lists: T[][]): T[] {
  const seen = new Map<string, T>();
  for (const list of lists) for (const row of list) if (!seen.has(row.id)) seen.set(row.id, row);
  return [...seen.values()];
}
