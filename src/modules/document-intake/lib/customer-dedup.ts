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
