import { describe, it, expect } from "vitest";
import { runConnectivitySweep } from "../lib/console.server";
import { CLOUD_INTEGRATIONS } from "../manifest";
import { containsSecret } from "../redaction";

/** Minimal stub of the existing cloud_integrations owner: every row disabled. */
function disabledRowsClient() {
  const rows = CLOUD_INTEGRATIONS.map((d) => ({
    id: `row-${d.key}`,
    service_key: d.key,
    provider: d.provider,
    project_id: null,
    region: d.region,
    enabled: false,
    status: "not_configured",
    auth_method: d.authMethod,
    service_account_email: null,
    permission_scope: "read",
    monthly_budget_aud: d.monthlyBudgetAud,
    estimated_month_spend_aud: 0,
    human_approval_required: true,
    last_test_at: null,
    last_success_at: null,
    last_error: null,
    notes: d.notes,
    updated_at: new Date().toISOString(),
  }));
  let inserts = 0;
  return {
    inserts: () => inserts,
    client: {
      from() {
        return {
          select: async () => ({ data: rows, error: null }),
          insert: async () => {
            inserts += 1;
            return { data: null, error: null };
          },
        };
      },
    },
  };
}

describe("connectivity sweep respects steward governance", () => {
  it("never probes a disabled integration and never flips the runtime row", async () => {
    const stub = disabledRowsClient();
    const sweep = await runConnectivitySweep(stub.client as never, null);

    expect(sweep.items).toHaveLength(CLOUD_INTEGRATIONS.length);
    for (const item of sweep.items) {
      expect(item.enabled).toBe(false);
      expect(item.health).toBeNull();
      expect(item.blockers.some((b) => b.includes("disabled in the Atlas cloud console"))).toBe(true);
    }
    // The sweep is a projection: it seeds nothing and enables nothing.
    expect(stub.inserts()).toBe(0);
  });

  it("returns names and statuses only, never secret-shaped material", async () => {
    const stub = disabledRowsClient();
    const sweep = await runConnectivitySweep(stub.client as never, null);
    expect(containsSecret(JSON.stringify(sweep))).toBe(false);
  });
});
