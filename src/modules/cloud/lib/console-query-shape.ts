// Shape check for SQL pasted into the Cloud Console dry-run test. Pure.
//
// The read-only guard in the warehouse adapter still applies afterwards; this
// narrows what an operator may send for validation to one read statement, so
// scripts, multi-statement text and non-query commands never leave Atlas.

export const CONSOLE_DRY_RUN_MAX_CHARS = 8000;

export function assertSingleReadStatement(input: string): string {
  const sql = (input ?? "").trim().replace(/;+\s*$/, "").trim();
  if (!sql) throw new Error("SQL is required.");
  if (sql.length > CONSOLE_DRY_RUN_MAX_CHARS) throw new Error("SQL is too long for a dry run.");
  if (sql.includes(";")) throw new Error("Only one statement can be dry-run at a time.");
  if (!/^(select|with)\b/i.test(sql)) throw new Error("Only a SELECT query can be dry-run.");
  return sql;
}
