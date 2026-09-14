// Regression guard over the applied migration corpus for the last remaining
// isolation gap: the polymorphic entity_* tables (entity_kind + entity_id, no
// FK to traverse), and the database-level cross-organisation write guards that
// bind even the privileged fixture importer.

import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";

const dir = "supabase/migrations";
const corpus = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(`${dir}/${f}`, "utf8"));
const sql = corpus.join("\n");

interface PolicyState { table: string; name: string; body: string }

function replayPolicies(): PolicyState[] {
  const live = new Map<string, PolicyState>();
  for (const file of corpus) {
    for (const m of file.matchAll(/DROP\s+POLICY\s+(?:IF\s+EXISTS\s+)?("[^"]+"|[\w]+)\s+ON\s+(?:public\.)?(\w+)/gi)) {
      live.delete(`${m[2]}::${m[1].replace(/"/g, "")}`);
    }
    for (const m of file.matchAll(
      /CREATE\s+POLICY\s+("[^"]+"|[\w]+)\s+ON\s+(?:public\.)?(\w+)([\s\S]*?);\s*(?:\n|$)/gi,
    )) {
      const name = m[1].replace(/"/g, "");
      const table = m[2];
      live.set(`${table}::${name}`, { table, name, body: m[3] });
    }
  }
  return [...live.values()];
}

const policies = replayPolicies();

/** Polymorphic tables whose rows may point at business-owned records. */
const POLYMORPHIC = ["entity_notes", "entity_attachments", "entity_attributes", "entity_tags", "entity_relationships"] as const;

describe("polymorphic entity_* isolation", () => {
  it.each(POLYMORPHIC)("%s has no staff policy outside the active organisation", (table) => {
    const offenders = policies
      .filter((p) => p.table === table && /is_staff\s*\(/i.test(p.body))
      .filter((p) => !/entity_in_active_org/i.test(p.body));
    expect(offenders.map((p) => p.name)).toEqual([]);
  });

  it.each(POLYMORPHIC)("%s scopes reads and writes alike", (table) => {
    const staff = policies.filter((p) => p.table === table && /is_staff\s*\(/i.test(p.body));
    expect(staff.length, `${table} has no staff policy at all`).toBeGreaterThan(0);
    for (const p of staff) {
      expect(p.body, `${table}.${p.name} USING`).toMatch(/USING[\s\S]*entity_in_active_org/i);
      expect(p.body, `${table}.${p.name} WITH CHECK`).toMatch(/WITH\s+CHECK[\s\S]*entity_in_active_org/i);
    }
  });

  it("checks both ends of a relationship edge, not just one", () => {
    const edge = policies.find((p) => p.table === "entity_relationships" && /is_staff/i.test(p.body));
    expect(edge).toBeDefined();
    expect(edge!.body).toMatch(/entity_in_active_org\(\s*from_kind\s*,\s*from_id\s*\)/i);
    expect(edge!.body).toMatch(/entity_in_active_org\(\s*to_kind\s*,\s*to_id\s*\)/i);
  });
});

describe("polymorphic resolver recognises only business-owned kinds", () => {
  // Last definition wins — that is the one live in the database.
  const defs = [...sql.matchAll(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.entity_scope\b[\s\S]*?\$\$;/gi)].map((m) => m[0]);
  const resolver = defs[defs.length - 1] ?? "";

  it("exists and is security definer with a pinned search_path", () => {
    expect(resolver).not.toBe("");
    expect(resolver).toMatch(/SECURITY\s+DEFINER/i);
    expect(resolver).toMatch(/SET\s+search_path\s*=\s*public/i);
  });

  it("resolves only business-owned kinds", () => {
    for (const kind of ["customer", "property", "lead", "job", "quote", "invoice", "communication", "asset"]) {
      expect(resolver.toLowerCase(), kind).toContain(`'${kind}'`);
    }
  });

  it("never treats an unrecognised kind as Atlas-global", () => {
    expect(resolver).toMatch(/ELSE[\s\S]*'unsupported_kind'/i);
    for (const kind of ["material", "supplier", "assembly", "holon", "software", "research"]) {
      expect(resolver.toLowerCase(), kind).not.toContain(`when '${kind}'`);
    }
  });

  it("hides rather than shares a row whose scope cannot be resolved", () => {
    const preds = [...sql.matchAll(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.entity_in_active_org\b[\s\S]*?\$\$;/gi)].map((m) => m[0]);
    const pred = preds[preds.length - 1] ?? "";
    expect(pred).not.toMatch(/IS\s+NULL\s+THEN\s+true/i);
    expect(pred).toMatch(/ELSE\s+false/i);
    expect(pred).toMatch(/active_organisation_id\(\s*auth\.uid\(\)\s*\)/i);
  });
});

describe("database-level cross-organisation write guards", () => {
  const GUARDED = ["jobs", "quotes", "invoices", "communications", "customer_properties", "document_uploads", "leads"] as const;

  it.each(GUARDED)("%s carries the coherence trigger on insert and update", (table) => {
    const re = new RegExp(
      `CREATE\\s+TRIGGER\\s+guard_org_coherence\\s+BEFORE\\s+INSERT\\s+OR\\s+UPDATE\\s+ON\\s+public\\.${table}\\b`,
      "i",
    );
    expect(sql).toMatch(re);
  });

  it("guards entity_relationships edges at write time, not only through RLS", () => {
    expect(sql).toMatch(/CREATE\s+TRIGGER\s+guard_entity_relationship_org\s+BEFORE\s+INSERT\s+OR\s+UPDATE\s+ON\s+public\.entity_relationships/i);
  });

  it("refuses rather than silently repairing a mixed-organisation record", () => {
    const assert = sql.match(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.assert_same_organisation[\s\S]*?\$\$;/i)?.[0] ?? "";
    expect(assert).toMatch(/RAISE\s+EXCEPTION/i);
    expect(assert).toMatch(/check_violation/i);
    // NULL (unowned) sides are ignored; only two distinct real owners refuse.
    expect(assert).toMatch(/WHERE\s+o\s+IS\s+NOT\s+NULL/i);
  });

  it("binds the privileged importer too — triggers are not role-conditional", () => {
    const guard = sql.match(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.guard_record_org_coherence[\s\S]*?\$\$;/i)?.[0] ?? "";
    expect(guard).not.toMatch(/service_role|is_staff|auth\.uid\(\)/i);
  });

  it("keeps the guard routines uncallable from the API surface", () => {
    for (const fn of ["guard_entity_relationship_org\\(\\)", "guard_record_org_coherence\\(\\)", "assert_same_organisation\\(uuid\\[\\]\\)"]) {
      expect(sql).toMatch(new RegExp(`REVOKE\\s+ALL\\s+ON\\s+FUNCTION\\s+public\\.${fn}\\s+FROM\\s+PUBLIC,\\s*anon,\\s*authenticated`, "i"));
    }
  });

  it("grants the resolver only to authenticated and service_role", () => {
    expect(sql).toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.entity_organisation_id\(text,\s*uuid\)\s+TO\s+authenticated,\s*service_role/i);
    expect(sql).toMatch(/REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.entity_in_active_org\(text,\s*uuid\)\s+FROM\s+PUBLIC,\s*anon/i);
  });
});
