import { describe, it, expect } from "vitest";
import { CLOUD_INTEGRATIONS } from "./manifest";
import { guideIntegration, guidanceQueue, overallReadiness, outstandingSecrets } from "./setup-guide";
import type { CloudIntegrationView, CloudIntegrationRow } from "./types";

const def = CLOUD_INTEGRATIONS[0]!;

function view(opts: {
  present?: boolean;
  enabled?: boolean;
  proven?: boolean;
  error?: string | null;
}): CloudIntegrationView {
  const present = opts.present ?? false;
  const row = {
    id: "r", service_key: def.key, provider: def.provider, project_id: null,
    region: null, enabled: opts.enabled ?? false, status: "not_configured",
    auth_method: def.authMethod, service_account_email: null, permission_scope: "read",
    monthly_budget_aud: 0, estimated_month_spend_aud: 0,
    last_success_at: opts.proven ? new Date().toISOString() : null,
    last_error: opts.error ?? null, notes: null, updated_at: new Date().toISOString(),
  } as unknown as CloudIntegrationRow;
  return {
    definition: def,
    row,
    envStatus: def.requiredEnvVars.map((name) => ({ name, present, required: true })),
    setupProgress: 0,
    status: "not_configured",
  };
}

describe("cloud setup guidance", () => {
  it("asks for credentials first", () => {
    const g = guideIntegration(view({}));
    expect(g.nextAction.kind).toBe("enable_apis");
    expect(g.missingSecrets.length).toBe(def.requiredEnvVars.length);
    expect(g.steps.find((s) => s.id === "enable")?.state).toBe("blocked");
  });

  it("asks to switch on once credentials are present", () => {
    const g = guideIntegration(view({ present: true }));
    expect(g.nextAction.kind).toBe("enable_integration");
  });

  it("asks for a test once enabled but unproven", () => {
    const g = guideIntegration(view({ present: true, enabled: true }));
    expect(g.nextAction.kind).toBe("run_test");
  });

  it("reports ready when proven", () => {
    const g = guideIntegration(view({ present: true, enabled: true, proven: true }));
    expect(g.nextAction.kind).toBe("none");
    expect(g.percent).toBe(1);
  });

  it("treats an unproven failure as critical", () => {
    const g = guideIntegration(view({ present: true, enabled: true, error: "403 denied" }));
    expect(g.nextAction.severity).toBe("critical");
    expect(g.steps.find((s) => s.id === "test")?.state).toBe("blocked");
  });

  it("orders failures ahead of unfinished setup", () => {
    const q = guidanceQueue([
      view({ present: true, enabled: true, proven: true }),
      view({ present: true, enabled: true, error: "boom" }),
    ]);
    expect(q[0]?.nextAction.severity).toBe("critical");
  });

  it("summarises readiness and outstanding secrets", () => {
    const views = [view({}), view({ present: true, enabled: true, proven: true })];
    const r = overallReadiness(views);
    expect(r.total).toBe(2);
    expect(r.ready).toBe(1);
    expect(r.awaitingCredentials).toBe(1);
    expect(outstandingSecrets(views).length).toBe(def.requiredEnvVars.length);
  });

  it("treats a fully present connector gateway as satisfying credentials", () => {
    const gatewayDef = CLOUD_INTEGRATIONS.find((d) => (d.gatewayEnvVars ?? []).length > 0)!;
    const gatewayView: CloudIntegrationView = {
      definition: gatewayDef,
      row: null,
      envStatus: [
        ...new Set([...gatewayDef.requiredEnvVars, ...(gatewayDef.gatewayEnvVars ?? [])]),
      ].map((name) => ({
        name,
        // Mirrors console.server.ts: gateway names present, required-only names absent.
        present: (gatewayDef.gatewayEnvVars ?? []).includes(name),
        required: gatewayDef.requiredEnvVars.includes(name),
      })),
      setupProgress: 0,
      status: "configured",
    };
    const g = guideIntegration(gatewayView);
    expect(g.nextAction.kind).toBe("enable_integration");
    expect(g.missingSecrets).toEqual([]);
    expect(g.steps.find((s) => s.id === "credentials")?.state).toBe("done");
    expect(outstandingSecrets([gatewayView])).toEqual([]);
  });
});
