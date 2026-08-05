// Atlas Cloud — the source of truth behind runtime enforcement. SERVER ONLY.
//
// Read-only. Uses the service-role client because enforcement must succeed even
// on unauthenticated internal paths (schedulers, health probes, agents).

import { DEFAULT_BUDGET_SETTINGS } from "../types";
import type { CloudBudgetSettings, CloudServiceKey } from "../types";
import type { BudgetSnapshot } from "./enforcement.server";

interface UsageRow {
  service_key: string;
  estimated_cost_aud: number | null;
  bytes_processed: number | null;
  occurred_at: string;
}

export function coerceSettings(row: Record<string, unknown> | null): CloudBudgetSettings {
  if (!row) return { ...DEFAULT_BUDGET_SETTINGS };
  const n = (k: keyof CloudBudgetSettings, fallback: number) =>
    Number(row[k] ?? fallback);
  return {
    promotional_credit_aud: n("promotional_credit_aud", 0),
    promotional_credit_expires_on: (row["promotional_credit_expires_on"] as string | null) ?? null,
    daily_budget_aud: n("daily_budget_aud", DEFAULT_BUDGET_SETTINGS.daily_budget_aud),
    monthly_budget_aud: n("monthly_budget_aud", DEFAULT_BUDGET_SETTINGS.monthly_budget_aud),
    vertex_per_request_ceiling_aud: n(
      "vertex_per_request_ceiling_aud",
      DEFAULT_BUDGET_SETTINGS.vertex_per_request_ceiling_aud,
    ),
    bigquery_max_bytes_billed: n("bigquery_max_bytes_billed", DEFAULT_BUDGET_SETTINGS.bigquery_max_bytes_billed),
    cloud_run_max_instances: n("cloud_run_max_instances", DEFAULT_BUDGET_SETTINGS.cloud_run_max_instances),
    storage_ceiling_gb: n("storage_ceiling_gb", DEFAULT_BUDGET_SETTINGS.storage_ceiling_gb),
    human_approval_threshold_aud: n(
      "human_approval_threshold_aud",
      DEFAULT_BUDGET_SETTINGS.human_approval_threshold_aud,
    ),
    emergency_disable: Boolean(row["emergency_disable"]),
  };
}

export function rollUpUsage(rows: UsageRow[], now: Date): Pick<BudgetSnapshot, "spentTodayAud" | "spentThisMonthAud" | "storedBytes"> {
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  let spentTodayAud = 0;
  let spentThisMonthAud = 0;
  let storedBytes = 0;
  for (const r of rows) {
    const aud = Number(r.estimated_cost_aud ?? 0);
    spentThisMonthAud += aud;
    if (r.occurred_at >= dayStart) spentTodayAud += aud;
    if (r.service_key === "cloud_storage") storedBytes += Number(r.bytes_processed ?? 0);
  }
  return { spentTodayAud, spentThisMonthAud, storedBytes };
}

export async function loadBudgetSnapshot(now = new Date()): Promise<BudgetSnapshot> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sb = supabaseAdmin as unknown as { from: (t: string) => any };
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  const [settingsRes, usageRes, integrationRes] = await Promise.all([
    sb.from("cloud_budget_settings").select("*").limit(1).maybeSingle(),
    sb
      .from("cloud_usage_events")
      .select("service_key,estimated_cost_aud,bytes_processed,occurred_at")
      .gte("occurred_at", monthStart),
    sb.from("cloud_integrations").select("service_key,enabled"),
  ]);

  const enabled: Partial<Record<CloudServiceKey, boolean>> = {};
  for (const r of (integrationRes.data ?? []) as { service_key: CloudServiceKey; enabled: boolean }[]) {
    enabled[r.service_key] = Boolean(r.enabled);
  }

  return {
    settings: coerceSettings(settingsRes.data ?? null),
    ...rollUpUsage((usageRes.data ?? []) as UsageRow[], now),
    enabled,
    fetchedAtMs: Date.now(),
  };
}
