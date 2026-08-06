// Atlas Cloud — read-only guard inspector.
//
// Debug-safe by construction: this module is pure. It never opens a connection,
// never resolves credentials, never touches governance or budget, and never
// executes the statement it is handed. It only shows what `assertReadOnly`
// sees — the folded view, the canonical view, and exactly which forbidden verb
// matched at which offset.
//
// This file is the single source of truth for the guard's lexical rules;
// `bigquery.server.ts` imports them so the inspector can never drift from the
// production guard.

/** Write verbs Atlas refuses to send to the warehouse. */
export const FORBIDDEN = /\b(DROP|DELETE|TRUNCATE|ALTER|CREATE|INSERT|UPDATE|MERGE|GRANT|REVOKE)\b/i;

/** Zero-width, invisible and bidi control characters — never semantic in SQL. */
export const INVISIBLE = /[\u00AD\u061C\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/** Unicode separators that BigQuery's lexer treats as ordinary whitespace. */
export const UNICODE_SPACE = /[\u0009-\u000D\u0085\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]+/g;

/** `-- line`, `# line` and block comments. */
export const COMMENTS = /--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\//g;

/**
 * Compatibility fold applied before the lexical match. Fullwidth, mathematical
 * and other compatibility look-alikes of a write verb fold to plain ASCII under
 * NFKC, so they cannot slip past the guard on appearance alone. Folding is
 * defensive only — NFKC cannot turn an ASCII write verb into something else.
 */
export function foldForGuard(sql: string): string {
  try {
    return sql.normalize("NFKC");
  } catch {
    return sql;
  }
}

/**
 * Formatting-insensitive view: invisible characters removed, comments replaced
 * by a space, Unicode separators collapsed. Closes bypasses such as a verb
 * split by zero-width joiners or interrupted by an inline block comment.
 */
export function canonicalForGuard(sql: string): string {
  return foldForGuard(sql)
    .replace(INVISIBLE, "")
    .replace(COMMENTS, " ")
    .replace(UNICODE_SPACE, " ")
    .trim();
}

export type GuardView = "raw" | "canonical";

export interface GuardMatch {
  /** The forbidden verb exactly as it appears in the matched view. */
  text: string;
  /** Character offset within that view. */
  index: number;
  /** 1-based line/column within that view, for pointing at a paste. */
  line: number;
  column: number;
  /** Which view caught it: the NFKC-folded original, or the canonical view. */
  view: GuardView;
  /** Lexical surroundings of the match — code, string, identifier or comment. */
  context: "code" | "string" | "identifier" | "comment";
  /** Short surrounding excerpt, with the match delimited by »« markers. */
  excerpt: string;
}

export interface InspectionTransforms {
  nfkcChanged: boolean;
  invisiblesRemoved: number;
  commentsStripped: number;
  whitespaceCollapsed: boolean;
  lengthRaw: number;
  lengthFolded: number;
  lengthCanonical: number;
}

export interface ReadOnlyInspection {
  verdict: "allowed" | "refused";
  /** NFKC-folded original — the first view the guard tests. */
  folded: string;
  /** Formatting-insensitive view — the second view the guard tests. */
  canonical: string;
  /** The match that would cause the refusal (the guard stops at the first). */
  match: GuardMatch | null;
  /** Every forbidden verb found in each view — context the guard itself skips. */
  allMatches: GuardMatch[];
  patternSource: string;
  transforms: InspectionTransforms;
  /** Human-readable reason, mirroring the documented conservative refusals. */
  notes: string[];
}

const EXCERPT_RADIUS = 32;

function positionOf(text: string, index: number): { line: number; column: number } {
  const before = text.slice(0, index);
  const lines = before.split("\n");
  return { line: lines.length, column: (lines[lines.length - 1]?.length ?? 0) + 1 };
}

function excerptAround(text: string, index: number, length: number): string {
  const start = Math.max(0, index - EXCERPT_RADIUS);
  const end = Math.min(text.length, index + length + EXCERPT_RADIUS);
  const head = (start > 0 ? "…" : "") + text.slice(start, index);
  const tail = text.slice(index + length, end) + (end < text.length ? "…" : "");
  return `${head}»${text.slice(index, index + length)}«${tail}`;
}

/**
 * Where an offset sits lexically: ordinary code, inside a quoted string, inside
 * a backtick-quoted identifier, or inside a comment. The guard does not make
 * this distinction — it is deliberately lexical — but the inspector reports it
 * so a conservative refusal is recognisable at a glance.
 */
export type LexicalContext = "code" | "string" | "identifier" | "comment";

export function lexicalContextAt(text: string, index: number): LexicalContext {
  let quote: '"' | "'" | "`" | null = null;
  let comment: "line" | "block" | null = null;
  for (let i = 0; i < index; i++) {
    const c = text[i]!;
    const next = text[i + 1];
    if (comment === "line") {
      if (c === "\n") comment = null;
      continue;
    }
    if (comment === "block") {
      if (c === "*" && next === "/") { comment = null; i++; }
      continue;
    }
    if (quote) {
      if (c === "\\") { i++; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === "-" && next === "-") { comment = "line"; i++; continue; }
    if (c === "#") { comment = "line"; continue; }
    if (c === "/" && next === "*") { comment = "block"; i++; continue; }
    if (c === '"' || c === "'" || c === "`") quote = c;
  }
  if (comment) return "comment";
  if (quote === "`") return "identifier";
  if (quote) return "string";
  return "code";
}

function matchesIn(text: string, view: GuardView): GuardMatch[] {
  const scanner = new RegExp(FORBIDDEN.source, "gi");
  const found: GuardMatch[] = [];
  for (const m of text.matchAll(scanner)) {
    const index = m.index ?? 0;
    found.push({
      text: m[0],
      index,
      ...positionOf(text, index),
      view,
      context: lexicalContextAt(text, index),
      excerpt: excerptAround(text, index, m[0].length),
    });
  }
  return found;
}


function countMatches(text: string, re: RegExp): number {
  return (text.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`)) ?? []).length;
}

/**
 * Explain what the guard would do with `sql`, without running anything.
 *
 * The verdict is computed with the same two-view logic as `assertReadOnly`:
 * the NFKC-folded original is tested first; only if it is clean is the
 * canonical view tested. Either match refuses.
 */
export function inspectReadOnly(sql: string): ReadOnlyInspection {
  const folded = foldForGuard(sql);
  const canonical = canonicalForGuard(sql);

  const rawMatches = matchesIn(folded, "raw");
  const canonicalMatches = matchesIn(canonical, "canonical");

  // Mirrors the guard: raw wins, canonical is only consulted when raw is clean.
  const match = rawMatches[0] ?? canonicalMatches[0] ?? null;

  const notes: string[] = [];
  if (match && match.view === "canonical") {
    notes.push(
      "Refused on the canonical view only: the write verb is disguised in the original text (comments, invisible characters or unusual spacing) and becomes visible after canonicalisation.",
    );
  }
  if (match && match.view === "raw" && match.context !== "code") {
    notes.push(
      `Documented conservative refusal: the verb sits inside a ${match.context === "comment" ? "comment" : match.context === "identifier" ? "quoted identifier" : "string literal"}, not in executable position. The guard is lexical, not a parser, so it refuses anyway.`,
    );
  }

  if (!match) {
    notes.push("No forbidden verb in either view. The guard would let this query proceed to governance and budget checks.");
  }
  if (folded !== sql) {
    notes.push("NFKC folding changed the input: compatibility look-alikes were folded to ASCII before matching.");
  }

  return {
    verdict: match ? "refused" : "allowed",
    folded,
    canonical,
    match,
    allMatches: [...rawMatches, ...canonicalMatches],
    patternSource: FORBIDDEN.source,
    transforms: {
      nfkcChanged: folded !== sql,
      invisiblesRemoved: countMatches(sql, INVISIBLE),
      commentsStripped: countMatches(folded, COMMENTS),
      whitespaceCollapsed: folded.replace(INVISIBLE, "").replace(COMMENTS, " ") !== canonical,
      lengthRaw: sql.length,
      lengthFolded: folded.length,
      lengthCanonical: canonical.length,
    },
    notes,
  };
}
