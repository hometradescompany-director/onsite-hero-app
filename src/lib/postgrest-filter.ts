/**
 * Turns free-text search into a value that is safe inside a PostgREST `.or()`
 * filter expression. Filter syntax characters (commas, parentheses, dots,
 * quotes, colons, backslashes, asterisks) and LIKE wildcards are removed so
 * caller text can only ever match as a literal substring, never add clauses.
 */
export function safeFilterSearch(input: string | null | undefined, maxLength = 100): string {
  return (input ?? "")
    .replace(/[,()."'`\\:*%_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/** `%term%` for ilike inside `.or()`, or null when nothing searchable remains. */
export function safeIlikePattern(input: string | null | undefined): string | null {
  const term = safeFilterSearch(input);
  return term ? `%${term}%` : null;
}

/** A filter-safe identifier token (letters, digits, underscore, hyphen), or null. */
export function safeFilterToken(input: string | null | undefined): string | null {
  const v = (input ?? "").trim();
  return /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : null;
}
