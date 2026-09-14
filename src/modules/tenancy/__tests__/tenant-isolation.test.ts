// Regression guard over the *applied migration code*: no Trade Hub operational
// table may end up with a staff policy that is not scoped to the caller's
// active organisation, and customer self-access must survive every rework.
//
// This replays every migration in order, tracking the surviving policy set per
// table, so a future migration that re-introduces a blanket `is_staff` policy
// on a business-owned table fails here.

import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";

/** Business-owned tables: ownership is the organisation, directly or derived. */
const BUSINESS_OWNED = [
  "customers", "properties", "leads", "customer_properties",
  "jobs", "quotes", "invoices", "invoice_payments", "job_photos", "communications",
  "messages", "job_documents", "maintenance_records", "job_costs",
  "quote_actions", "quote_line_items", "line_item_comments", "quote_versions",
  "quote_snapshots", "quote_module_instances", "quote_module_option_selections",
  "invoice_reminder_log", "invoice_reminder_policies", "recurring_schedules",
  "inspiration_requests", "communication_links", "communication_sync_state",
  "property_assets", "property_components", "document_uploads", "receipt_items",
  "migration_batches", "migration_entity_map",
] as const;

interface PolicyState { table: string; name: string; body: string }

function replayPolicies(): PolicyState[] {
  const dir = "supabase/migrations";
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const live = new Map<string, PolicyState>();

  for (const file of files) {
    const sql = readFileSync(`${dir}/${file}`, "utf8");

    for (const m of sql.matchAll(/DROP\s+POLICY\s+(?:IF\s+EXISTS\s+)?("[^"]+"|[\w]+)\s+ON\s+(?:public\.)?(\w+)/gi)) {
      live.delete(`${m[2]}::${m[1].replace(/"/g, "")}`);
    }
    for (const m of sql.matchAll(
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

describe("tenant isolation — no unscoped staff surface survives", () => {
  it("replays a non-trivial policy set from the migration corpus", () => {
    expect(policies.length).toBeGreaterThan(50);
  });

  it.each(BUSINESS_OWNED)("%s has no staff policy outside the active organisation", (table) => {
    const offenders = policies
      .filter((p) => p.table === table)
      .filter((p) => /is_staff\s*\(/i.test(p.body))
      .filter((p) => !/active_org|in_active_org/i.test(p.body));
    expect(offenders.map((p) => p.name)).toEqual([]);
  });

  it.each(BUSINESS_OWNED)("%s is reachable by staff only through an active-organisation predicate", (table) => {
    const staffPolicies = policies.filter((p) => p.table === table && /is_staff\s*\(/i.test(p.body));
    expect(staffPolicies.length).toBeGreaterThan(0);
    for (const p of staffPolicies) {
      expect(p.body, `${table}.${p.name}`).toMatch(/active_org/i);
    }
  });

  it("scopes SELECT, INSERT and UPDATE alike on representative leaf tables", () => {
    for (const table of ["messages", "quote_line_items", "property_assets", "migration_entity_map", "document_uploads"]) {
      const staff = policies.filter((p) => p.table === table && /is_staff\s*\(/i.test(p.body));
      expect(staff.length, table).toBeGreaterThan(0);
      // FOR ALL covers select/insert/update/delete; any narrower policy must
      // still carry the predicate, which the previous test asserts.
      const covered = staff.some((p) => /FOR\s+ALL/i.test(p.body)) || staff.length >= 3;
      expect(covered, `${table} staff access is not fully covered`).toBe(true);
      // Writes are checked too, not just reads.
      expect(staff.some((p) => /WITH\s+CHECK[\s\S]*active_org/i.test(p.body)), `${table} write path`).toBe(true);
    }
  });

  it("preserves customer self-access on the reworked tables", () => {
    for (const table of [
      "properties", "customer_properties", "property_assets", "property_components",
      "messages", "job_documents", "maintenance_records", "quote_line_items",
    ]) {
      const self = policies.filter(
        (p) => p.table === table && /c\.user_id\s*=\s*auth\.uid\(\)|user_id\s*=\s*auth\.uid\(\)/.test(p.body),
      );
      expect(self.length, `${table} lost customer self-access`).toBeGreaterThan(0);
    }
  });

  it("keeps the import ledger inside the organisation for normal staff", () => {
    for (const table of ["migration_batches", "migration_entity_map"]) {
      const staff = policies.filter((p) => p.table === table && /is_staff/i.test(p.body));
      expect(staff.every((p) => /in_active_org\(\s*organisation_id\s*\)/i.test(p.body)), table).toBe(true);
    }
  });

  it("derives ownership through existing roots rather than a sprayed column", () => {
    // Only genuinely independent roots carry organisation_id directly.
    const direct = policies.filter((p) => /in_active_org\(\s*organisation_id\s*\)/i.test(p.body)).map((p) => p.table);
    expect(new Set(direct)).toEqual(
      new Set([
        "customers", "properties", "leads",
        "document_uploads", "invoice_reminder_policies",
        "migration_batches", "migration_entity_map",
      ]),
    );
  });
});
