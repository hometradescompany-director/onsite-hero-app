// Regression guard for the security findings selected on 26 December 2026.
// These assert the rules that hold the fixes in place, read from the applied
// migration and the server code, without contacting a database.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const sql = readFileSync("drizzle/migrations/0022_selected_security_findings_2026_12_26.sql", "utf8");
const read = (p: string) => readFileSync(p, "utf8");

describe("selected findings, 26 December 2026", () => {
  it("lets no signed-in caller write cloud check history or permission history", () => {
    expect(sql).toMatch(/REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public\.cloud_health_checks FROM authenticated, anon/);
    expect(sql).toMatch(/REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public\.permission_checks FROM authenticated, anon/);
    expect(sql).toMatch(/DROP POLICY IF EXISTS "permission_checks insert by staff"/);
    expect(sql).not.toMatch(/CREATE POLICY[^;]*ON public\.(cloud_health_checks|permission_checks)\s+FOR (ALL|INSERT|UPDATE|DELETE)/);
  });

  it("records connection test results only from the health check", () => {
    expect(sql).toMatch(/NEW\.last_success_at := OLD\.last_success_at/);
    expect(sql).toMatch(/connection test results are recorded only by the health check/);
  });

  it("decides an ordinary approval request once and keeps its requester", () => {
    const ordinary = sql.slice(sql.indexOf("IF OLD.permission_key <> 'github.pull_request.open' AND NEW.permission_key"));
    const branch = ordinary.slice(0, ordinary.indexOf("RETURN NEW;"));
    expect(branch).toMatch(/NEW\.requested_by IS DISTINCT FROM OLD\.requested_by/);
    expect(branch).toMatch(/IF OLD\.status <> 'pending' THEN RAISE EXCEPTION 'approval already decided'/);
    expect(read("src/modules/permissions/lib/permissions.functions.ts")).toMatch(/\.eq\("status", "pending"\)/);
  });

  it("pins added-on dates and attribute windows for signed-in writers", () => {
    for (const t of ["entity_attachments", "entity_notes", "entity_relationships", "codex_documents"]) {
      expect(sql).toMatch(new RegExp(`CREATE TRIGGER ${t}_pin_created_at BEFORE INSERT OR UPDATE ON public\\.${t}`));
    }
    expect(sql).toMatch(/NEW\.effective_from := OLD\.effective_from/);
    expect(sql).toMatch(/IF OLD\.effective_to IS NOT NULL THEN\s+NEW\.effective_to := OLD\.effective_to/);
  });

  it("lets only the owner change steward scoring rules", () => {
    const writes = sql.match(/CREATE POLICY "Observation kinds (inserted|updated|deleted) by owner"[^;]*;/g) ?? [];
    expect(writes).toHaveLength(3);
    for (const w of writes) expect(w).not.toMatch(/'admin'/);
  });

  it("ends a former customer's view of property condition and asset records", () => {
    const policies = sql.match(/CREATE POLICY property_(components|assets)_customer_read[^;]*;/g) ?? [];
    expect(policies).toHaveLength(2);
    for (const p of policies) expect(p).toMatch(/cp\.valid_to IS NULL/);
  });

  it("keeps the notification signing key out of staff reads", () => {
    expect(sql).toMatch(/REVOKE SELECT ON public\.diamond_notification_channels FROM authenticated, anon/);
    const grant = sql.match(/GRANT SELECT \(([^)]*)\)\s+ON public\.diamond_notification_channels TO authenticated/);
    expect(grant?.[1]).toBeDefined();
    expect(grant?.[1]).not.toMatch(/signing_secret/);
  });

  it("refuses an invitation whose issuer no longer manages researcher access", () => {
    const src = read("src/modules/research-access/lib/research-access.server.ts");
    const check = src.indexOf("issuerStillAuthorised");
    const grant = src.indexOf('.upsert({ user_id: input.userId, role: "researcher" }');
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(grant);
  });

  it("serves the architecture map only through the staff-checked server read", () => {
    const route = read("src/routes/_app.more.architecture.subsystems.tsx");
    expect(route).not.toMatch(/from "@\/atlas\/subsystem-map"|from "@\/atlas\/subsystems"/);
    const fn = read("src/atlas/subsystem-map.functions.ts");
    expect(fn).toMatch(/rpc\("is_staff"/);
    expect(fn).toMatch(/staff !== true/);
    expect(fn).not.toMatch(/^import .*subsystem-map"/m);
  });

  describe("second set", () => {
    const sql2 = readFileSync("drizzle/migrations/0023_selected_security_findings_authorship_usage.sql", "utf8");

    it("never lets recorded cloud spend go down", () => {
      expect(sql2).toMatch(/CHECK \(estimated_cost_aud >= 0\)/);
      expect(sql2).toMatch(/CHECK \(bytes_processed >= 0\)/);
      expect(sql2).toMatch(/REVOKE UPDATE, DELETE, TRUNCATE ON public\.cloud_usage_events FROM authenticated, anon/);
      expect(sql2).not.toMatch(/CREATE POLICY[^;]*ON public\.cloud_usage_events\s+FOR (ALL|UPDATE|DELETE)/);
    });

    it("writes the usage ledger from the server, not the caller's session", () => {
      const src = read("src/modules/cloud/lib/console.server.ts");
      const fn = src.slice(src.indexOf("export async function recordUsage"));
      const body = fn.slice(0, fn.indexOf("\n}\n"));
      expect(body).toMatch(/await evidenceWriter\(\)/);
      expect(body).not.toMatch(/supabase\.from\(/);
    });

    it("pins who uploaded an attachment and who created a message", () => {
      expect(sql2).toMatch(/IF TG_OP = 'INSERT' THEN NEW\.uploaded_by := auth\.uid\(\); ELSE NEW\.uploaded_by := OLD\.uploaded_by/);
      expect(sql2).toMatch(/NEW\.created_by := auth\.uid\(\)/);
      expect(sql2).toMatch(/NEW\.created_by := OLD\.created_by/);
    });

    it("opens a customer-property link at creation and closes it once", () => {
      expect(sql2).toMatch(/NEW\.valid_from := OLD\.valid_from/);
      expect(sql2).toMatch(/IF OLD\.valid_to IS NOT NULL THEN\s+NEW\.valid_to := OLD\.valid_to/);
      expect(sql2).toMatch(/CREATE TRIGGER customer_properties_guard_window BEFORE INSERT OR UPDATE/);
    });
  });
});
