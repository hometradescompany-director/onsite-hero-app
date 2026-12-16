// Atlas Cloud — server function surface. THIN WRAPPER ONLY.
// All logic lives in ./console.server.ts.

import { createServerFn } from "@tanstack/react-start";
import { assertSingleReadStatement } from "./console-query-shape";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { CloudBudgetSettings, CloudServiceKey } from "../types";

export const getCloudOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const m = await import("./console.server");
    await m.requireCloudAdmin(context.supabase as never, context.userId);
    const rows = await m.ensureIntegrationRows(context.supabase as never);
    const [settings, spend] = await Promise.all([
      m.readBudgetSettings(context.supabase as never),
      m.readSpendRollup(context.supabase as never),
    ]);
    const { data: checks } = await (context.supabase as never as { from: (t: string) => any })
      .from("cloud_health_checks")
      .select("*")
      .order("checked_at", { ascending: false })
      .limit(25);
    return {
      integrations: m.buildIntegrationViews(rows),
      settings,
      spend,
      recentChecks: checks ?? [],
    };
  });

export const setCloudIntegrationEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { serviceKey: CloudServiceKey; enabled: boolean }) => {
    if (!i?.serviceKey) throw new Error("serviceKey is required.");
    return { serviceKey: i.serviceKey, enabled: Boolean(i.enabled) };
  })
  .handler(async ({ data, context }) => {
    const m = await import("./console.server");
    await m.requireCloudAdmin(context.supabase as never, context.userId);
    return m.setIntegrationEnabled(context.supabase as never, data.serviceKey, data.enabled, context.userId);
  });

export const updateCloudBudgetSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: Partial<CloudBudgetSettings>) => i ?? {})
  .handler(async ({ data, context }) => {
    const m = await import("./console.server");
    await m.requireCloudAdmin(context.supabase as never, context.userId);
    return m.writeBudgetSettings(context.supabase as never, data, context.userId);
  });

export const testCloudIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { serviceKey: CloudServiceKey }) => {
    if (!i?.serviceKey) throw new Error("serviceKey is required.");
    return { serviceKey: i.serviceKey };
  })
  .handler(async ({ data, context }) => {
    const m = await import("./console.server");
    await m.requireCloudAdmin(context.supabase as never, context.userId);
    return m.runHealthCheck(context.supabase as never, data.serviceKey, context.userId);
  });

/** Test interface: one governed Vertex call, budget-checked and recorded. */
export const testCloudModelCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { model: string; prompt: string; structured?: boolean }) => {
    const prompt = (i?.prompt ?? "").trim();
    if (!prompt) throw new Error("A prompt is required.");
    return { model: i?.model || "gemini-2.5-flash", prompt: prompt.slice(0, 4000), structured: Boolean(i?.structured) };
  })
  .handler(async ({ data, context }) => {
    const m = await import("./console.server");
    await m.requireCloudAdmin(context.supabase as never, context.userId);
    return m.runModelTest(context.supabase as never, data, context.userId);
  });

/** Test interface: a BigQuery dry run. Never bills. */
export const testCloudQuery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { sql: string }) => {
    return { sql: assertSingleReadStatement(typeof i?.sql === "string" ? i.sql : "") };
  })
  .handler(async ({ data, context }) => {
    const m = await import("./console.server");
    await m.requireCloudAdmin(context.supabase as never, context.userId);
    return m.runGovernedQueryForConsole(context.supabase as never, {
      sql: data.sql,
      dryRun: true,
      attribution: { purpose: "health_check", actorUserId: context.userId },
    });
  });

/**
 * Debug-safe guard inspector: canonicalises the pasted SQL and reports which
 * forbidden pattern matched and where. It never executes the statement, never
 * reaches governance, budget or the warehouse, and returns no credentials.
 */
export const inspectReadOnlyQuery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { sql: string }) => {
    const sql = i?.sql ?? "";
    if (!sql.trim()) throw new Error("SQL is required.");
    return { sql: sql.slice(0, 20000) };
  })
  .handler(async ({ data, context }) => {
    const m = await import("./console.server");
    await m.requireCloudAdmin(context.supabase as never, context.userId);
    const { inspectReadOnly } = await import("../providers/read-only-inspect");
    return inspectReadOnly(data.sql);
  });

/**
 * Read-only connectivity sweep across every declared integration. Probes only
 * where configuration is present; returns presence, health and typed blockers.
 * Never returns a credential value.
 */
export const runCloudConnectivitySweep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const m = await import("./console.server");
    await m.requireCloudAdmin(context.supabase as never, context.userId);
    return m.runConnectivitySweep(context.supabase as never, context.userId);
  });
