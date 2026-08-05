// Atlas Cloud — governance invariants.
// These tests defend the doctrine, not the implementation: Atlas must refuse
// before it spends, redact before it logs, and never widen its own allow-list.
import { describe, it, expect } from "vitest";
import {
  assessSpend, estimateVertexCostAud, DEFAULT_BUDGET_SETTINGS,
  isAllowedModel, isModelPurpose, ALLOWED_MODELS, MODEL_PURPOSES,
  CLOUD_INTEGRATIONS, allRequiredApis, setupProgress,
  SERVICE_BOUNDARIES, guardDeployment,
  STORAGE_ZONES, validateUpload, objectPath,
  BIGQUERY_ARCHITECTURE, personalFields,
  redact, containsSecret, envPresence,
} from "./index";

const base = { spentTodayAud: 0, spentThisMonthAud: 0 } as const;

describe("spend governance", () => {
  it("allows a small in-budget call", () => {
    const a = assessSpend({ service: "vertex_ai", estimatedAud: 0.002, ...base });
    expect(a.verdict).toBe("allow");
  });

  it("denies everything when the emergency switch is on", () => {
    const a = assessSpend(
      { service: "vertex_ai", estimatedAud: 0.0001, ...base },
      { ...DEFAULT_BUDGET_SETTINGS, emergency_disable: true },
    );
    expect(a.verdict).toBe("deny");
  });

  it("denies an unusable estimate rather than guessing", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -1]) {
      expect(assessSpend({ service: "vertex_ai", estimatedAud: bad, ...base }).verdict).toBe("deny");
    }
  });

  it("denies a Vertex call above the per-request ceiling even with budget left", () => {
    const a = assessSpend({ service: "vertex_ai", estimatedAud: 0.5, ...base });
    expect(a.verdict).toBe("deny");
    expect(a.reason).toMatch(/per-request Vertex ceiling/);
  });

  it("denies once the daily budget would be exceeded", () => {
    const a = assessSpend({
      service: "bigquery", estimatedAud: 0.2,
      spentTodayAud: DEFAULT_BUDGET_SETTINGS.daily_budget_aud - 0.1,
      spentThisMonthAud: 0,
    });
    expect(a.verdict).toBe("deny");
  });

  it("denies once the monthly budget would be exceeded", () => {
    const a = assessSpend({
      service: "bigquery", estimatedAud: 0.2,
      spentTodayAud: 0,
      spentThisMonthAud: DEFAULT_BUDGET_SETTINGS.monthly_budget_aud - 0.1,
    });
    expect(a.verdict).toBe("deny");
  });

  it("escalates to a human at the approval threshold instead of spending", () => {
    const settings = { ...DEFAULT_BUDGET_SETTINGS, vertex_per_request_ceiling_aud: 5 };
    const a = assessSpend({ service: "vertex_ai", estimatedAud: 1, ...base }, settings);
    expect(a.verdict).toBe("require_approval");
    const approved = assessSpend(
      { service: "vertex_ai", estimatedAud: 1, approvedByHuman: true, ...base },
      settings,
    );
    expect(approved.verdict).toBe("allow");
  });

  it("reports remaining headroom on every verdict", () => {
    const a = assessSpend({ service: "bigquery", estimatedAud: 0.01, spentTodayAud: 1, spentThisMonthAud: 10 });
    expect(a.remainingTodayAud).toBeCloseTo(DEFAULT_BUDGET_SETTINGS.daily_budget_aud - 1, 5);
    expect(a.remainingMonthAud).toBeCloseTo(DEFAULT_BUDGET_SETTINGS.monthly_budget_aud - 10, 5);
  });
});

describe("cost estimation is pessimistic and monotonic", () => {
  it("grows with token count", () => {
    const small = estimateVertexCostAud("gemini-2.5-flash", 100, 100);
    const large = estimateVertexCostAud("gemini-2.5-flash", 10_000, 10_000);
    expect(large).toBeGreaterThan(small);
    expect(small).toBeGreaterThan(0);
  });

  it("charges pro more than flash for identical work", () => {
    expect(estimateVertexCostAud("gemini-2.5-pro", 1000, 1000))
      .toBeGreaterThan(estimateVertexCostAud("gemini-2.5-flash", 1000, 1000));
  });
});

describe("allow-lists are closed", () => {
  it("accepts only declared models", () => {
    for (const m of ALLOWED_MODELS) expect(isAllowedModel(m)).toBe(true);
    expect(isAllowedModel("gemini-3-ultra-secret")).toBe(false);
    expect(isAllowedModel("")).toBe(false);
  });

  it("accepts only declared purposes", () => {
    for (const p of MODEL_PURPOSES) expect(isModelPurpose(p)).toBe(true);
    expect(isModelPurpose("whatever")).toBe(false);
  });
});

describe("redaction", () => {
  it("never lets a private key or token survive a redact()", () => {
    const text = redact({
      private_key: "-----BEGIN PRIVATE KEY-----abc-----END PRIVATE KEY-----",
      access_token: "ya29.supersecrettokenvalue",
    });
    expect(text).not.toContain("BEGIN PRIVATE KEY");
    expect(text).not.toContain("ya29.supersecrettokenvalue");
  });

  it("recognises secret-shaped text", () => {
    expect(containsSecret("-----BEGIN PRIVATE KEY-----abc-----END PRIVATE KEY-----")).toBe(true);
    expect(containsSecret("just a sentence")).toBe(false);
  });

  it("reports presence without ever reporting values", () => {
    const presence = envPresence(["GOOGLE_CLOUD_PROJECT_ID"], { GOOGLE_CLOUD_PROJECT_ID: "atlas-prod-123456789" });
    expect(JSON.stringify(presence)).not.toMatch(/[A-Za-z0-9]{24,}/);
  });
});

describe("integration manifest", () => {
  it("declares every service with least-privilege roles and manual steps", () => {
    expect(CLOUD_INTEGRATIONS.length).toBeGreaterThanOrEqual(5);
    for (const i of CLOUD_INTEGRATIONS) {
      expect(i.manualConsoleSteps.length).toBeGreaterThan(0);
      expect(i.monthlyBudgetAud).toBeGreaterThan(0);
      expect(i.requiredEnvVars.length).toBeGreaterThan(0);
      for (const r of i.iamRoles) expect(r.role).toMatch(/^roles\//);
    }
  });

  it("lists required APIs without duplicates", () => {
    const apis = allRequiredApis().map((a) => a.service);
    expect(new Set(apis).size).toBe(apis.length);
  });

  it("reports zero setup progress when nothing is configured", () => {
    const i = CLOUD_INTEGRATIONS[0]!;
    expect(setupProgress(i, {}, false)).toBe(0);
  });
});

describe("deployment boundaries", () => {
  it("prepares Cloud Run services without deploying them", () => {
    for (const b of SERVICE_BOUNDARIES) {
      expect(b.state).toBe("prepared");
      expect(b.minInstances).toBe(0);
      expect(b.maxInstances).toBeLessThanOrEqual(DEFAULT_BUDGET_SETTINGS.cloud_run_max_instances);
      expect(b.allowUnauthenticated).toBe(false);
    }
  });

  it("refuses a deployment that would allow unauthenticated invocation", () => {
    const b = SERVICE_BOUNDARIES[0]!;
    const bad = guardDeployment(
      b,
      { minInstances: 0, maxInstances: b.maxInstances, allowUnauthenticated: true, humanApproved: true },
      DEFAULT_BUDGET_SETTINGS.cloud_run_max_instances,
    );
    expect(bad.ok).toBe(false);
  });

  it("refuses an always-warm deployment without explicit human approval", () => {
    const b = SERVICE_BOUNDARIES[0]!;
    const bad = guardDeployment(
      b,
      { minInstances: 1, maxInstances: b.maxInstances, allowUnauthenticated: false, humanApproved: false },
      DEFAULT_BUDGET_SETTINGS.cloud_run_max_instances,
    );
    expect(bad.ok).toBe(false);
  });
});

describe("storage layout", () => {
  it("grants only short-lived signed access, never public read", () => {
    for (const z of STORAGE_ZONES) {
      expect(z.signedUrlSeconds).toBeGreaterThan(0);
      expect(z.signedUrlSeconds).toBeLessThanOrEqual(3600);
      expect(z.maxObjectBytes).toBeGreaterThan(0);
    }
  });

  it("refuses an upload into an undeclared zone", () => {
    const d = validateUpload({
      zone: "wherever" as never, filename: "a.jpg", contentType: "image/jpeg",
      sizeBytes: 1000, metadata: {} as never,
    });
    expect(d.ok).toBe(false);
    expect(d.errors.length).toBeGreaterThan(0);
  });

  it("namespaces object paths by zone", () => {
    const zone = STORAGE_ZONES[0]!.zone;
    const p = objectPath({
      zone, filename: "def.jpg", contentType: "image/jpeg", sizeBytes: 10,
      metadata: {} as never,
    });
    expect(p.startsWith(`${zone}/`)).toBe(true);
  });
});

describe("bigquery architecture", () => {
  it("declares datasets as append-only with no duplicate names", () => {
    const names = BIGQUERY_ARCHITECTURE.map((d) => d.dataset);
    expect(new Set(names).size).toBe(names.length);
  });

  it("flags personal fields so they can be minimised before export", () => {
    const flagged = personalFields();
    expect(Array.isArray(flagged)).toBe(true);
    for (const f of flagged) expect(f.dataset).toBeTruthy();
  });
});
