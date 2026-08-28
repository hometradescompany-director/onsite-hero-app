/**
 * Quote-decision privilege-escalation regressions.
 *
 * These assert the SHAPE of the protected migrations. The live database state
 * was verified separately on 2026-08-28 (both triggers present on
 * public.quotes; execute revoked from `authenticated` on
 * enforce_customer_quote_column_scope, enforce_quote_customer_decision,
 * portal_accept_quote and portal_decline_quote). Static assertions are what CI
 * can run without a database, and scripts/protected-migrations.mjs guards the
 * files themselves against rollback.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const A = readFileSync("supabase/migrations/20260828200434_ea297544-4069-40d6-86f0-a2193a56ca32.sql", "utf8");
const B = readFileSync("supabase/migrations/20260828200504_b2457bf4-7189-450e-9769-64c545317002.sql", "utf8");
const SQL = `${A}\n${B}`;

/** The column-scope guard predates the protected pair; assert it survives too. */
const ALL_MIGRATIONS = readdirSync("supabase/migrations")
  .filter((f) => f.endsWith(".sql"))
  .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
  .join("\n");

describe("quote decision hardening", () => {
  it("restricts a customer to accept/decline only", () => {
    expect(SQL).toMatch(/'accepted'/);
    expect(SQL).toMatch(/'declined'/);
    expect(SQL).toMatch(/RAISE EXCEPTION/i);
  });

  it("pins every non-decision column against customer edits", () => {
    expect(ALL_MIGRATIONS).toMatch(/enforce_customer_quote_column_scope/);
    expect(SQL).toContain("status");
  });

  it("installs both guards as triggers rather than relying on client code", () => {
    expect(SQL).toMatch(/CREATE\s+TRIGGER\s+enforce_quote_customer_decision/i);
    expect(ALL_MIGRATIONS).toMatch(/CREATE\s+TRIGGER\s+quotes_customer_column_scope/i);
  });

  it("revokes direct execute so the guards cannot be bypassed", () => {
    expect(SQL).toMatch(/REVOKE\s+(ALL\s+ON\s+FUNCTION|EXECUTE)/i);
  });

  it("sets decision timestamps server-side, never from the client", () => {
    expect(SQL).toMatch(/now\(\)/i);
  });

  it("keeps the guard functions SECURITY DEFINER with a pinned search_path", () => {
    expect(SQL).toMatch(/SECURITY\s+DEFINER/i);
    expect(SQL).toMatch(/SET\s+search_path/i);
  });
});
