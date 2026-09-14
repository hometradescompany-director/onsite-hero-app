// P0 hardening guard: unknown / unsupported / missing / unresolved scope must
// never be equivalent to Atlas-global. Replays the applied migration corpus and
// asserts the *final* definition of each scope helper, so a later migration
// cannot quietly restore "NULL means visible to everyone".

import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";

const dir = "supabase/migrations";
const sql = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(`${dir}/${f}`, "utf8"))
  .join("\n");

/** Last definition wins — that is the one actually live in the database. */
function finalDefinition(name: string): string {
  const re = new RegExp(`CREATE\\s+OR\\s+REPLACE\\s+FUNCTION\\s+public\\.${name}\\b[\\s\\S]*?\\$\\$;`, "gi");
  const all = [...sql.matchAll(re)].map((m) => m[0]);
  expect(all.length, `${name} is never defined`).toBeGreaterThan(0);
  return all[all.length - 1]!;
}

describe("typed scope resolution", () => {
  const scope = finalDefinition("entity_scope");

  it("returns a status alongside the organisation", () => {
    expect(scope).toMatch(/RETURNS\s+TABLE\s*\(\s*status\s+text\s*,\s*organisation_id\s+uuid\s*\)/i);
    expect(scope).toMatch(/SECURITY\s+DEFINER/i);
    expect(scope).toMatch(/SET\s+search_path\s*=\s*public/i);
  });

  it("distinguishes every way a scope can be absent", () => {
    for (const status of ["null_input", "unsupported_kind", "missing_row", "unresolved_owner", "scoped"]) {
      expect(scope, status).toContain(`'${status}'`);
    }
  });

  it("treats an unknown kind as unsupported rather than global", () => {
    expect(scope).toMatch(/ELSE[\s\S]*'unsupported_kind'/i);
    // 'global' exists only as an explicit, currently empty extension point.
    expect(scope).not.toMatch(/^\s*WHEN\s+lower\(_kind\)[\s\S]*'global'/im);
  });

  it("resolves legacy_customer lineage through the canonical customer", () => {
    expect(scope).toMatch(/WHEN\s+'legacy_customer'\s+THEN[\s\S]*?FROM\s+public\.customers/i);
  });

  it("reports a row that exists but has no owner as unresolved, not global", () => {
    expect(scope).toMatch(/_org\s+IS\s+NULL[\s\S]*?'unresolved_owner'/i);
  });
});

describe("RLS predicate fails closed", () => {
  const pred = finalDefinition("entity_in_active_org");

  it("allows only a resolved active-organisation match or an explicit global", () => {
    expect(pred).toMatch(/status\s*=\s*'scoped'/i);
    expect(pred).toMatch(/status\s*=\s*'global'/i);
    expect(pred).toMatch(/ELSE\s+false/i);
    expect(pred).toMatch(/COALESCE\([\s\S]*,\s*false\)/i);
    // The pre-hardening semantics must not survive.
    expect(pred).not.toMatch(/IS\s+NULL\s+THEN\s+true/i);
  });
});

describe("entity_organisation_id keeps its signature but not its ambiguity", () => {
  const fn = finalDefinition("entity_organisation_id");

  it("returns a uuid only for a genuinely scoped entity", () => {
    expect(fn).toMatch(/RETURNS\s+uuid/i);
    expect(fn).toMatch(/entity_scope\(\s*_kind\s*,\s*_id\s*\)/i);
    expect(fn).toMatch(/status\s*=\s*'scoped'/i);
  });
});

describe("relationship write guard refuses unresolved endpoints", () => {
  const guard = finalDefinition("guard_entity_relationship_org");

  it("checks both ends against the typed status", () => {
    const checks = [...guard.matchAll(/status\s+NOT\s+IN\s*\(\s*'scoped'\s*,\s*'global'\s*\)/gi)];
    expect(checks.length).toBe(2);
  });

  it("raises a check violation naming the reason", () => {
    expect(guard).toMatch(/RAISE\s+EXCEPTION[\s\S]*relationship refused/i);
    expect(guard).toMatch(/ERRCODE\s*=\s*'check_violation'/i);
  });

  it("still refuses a cross-organisation edge", () => {
    expect(guard).toMatch(/assert_same_organisation/i);
  });

  it("binds every role, including the privileged importer", () => {
    expect(guard).not.toMatch(/service_role|is_staff|auth\.uid\(\)/i);
    expect(sql).toMatch(
      /REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.guard_entity_relationship_org\(\)\s+FROM\s+PUBLIC,\s*anon,\s*authenticated/i,
    );
  });
});

describe("scope helpers stay off the anonymous surface", () => {
  it.each(["entity_scope\\(text, uuid\\)", "entity_organisation_id\\(text, uuid\\)", "entity_in_active_org\\(text, uuid\\)"])(
    "%s is revoked from anon and granted to authenticated + service_role",
    (sig) => {
      expect(sql).toMatch(new RegExp(`REVOKE\\s+ALL\\s+ON\\s+FUNCTION\\s+public\\.${sig}\\s+FROM\\s+PUBLIC,\\s*anon`, "i"));
      expect(sql).toMatch(new RegExp(`GRANT\\s+EXECUTE\\s+ON\\s+FUNCTION\\s+public\\.${sig}\\s+TO\\s+authenticated,\\s*service_role`, "i"));
    },
  );
});
