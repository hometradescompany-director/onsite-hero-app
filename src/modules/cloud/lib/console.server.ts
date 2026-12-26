// Atlas Cloud — console + governance helpers. SERVER ONLY.
//
// All the logic behind the cloud server functions lives here so the
// *.functions.ts file stays a thin wrapper (server-fn splitting requirement).

import { CLOUD_INTEGRATIONS, getCloudIntegration, setupProgress } from "../manifest";
import { assessSpend, estimateTokens, validateBudgetSettings } from "../budgets";
import { DEFAULT_BUDGET_SETTINGS } from "../types";
import type {
  CloudBudgetSettings, CloudIntegrationDefinition, CloudIntegrationRow,
  CloudIntegrationView, CloudServiceKey, CloudSpendAttribution, ConnectionStatus,
} from "../types";
import { envPresence, redact } from "../redaction";
import {
  assessIntegrationConnectivity, summariseConnectivity,
} from "../connectivity";
import type { ConnectivitySummary, IntegrationConnectivity } from "../connectivity";
import { isCloudError } from "../errors";
import { authMethodInUse } from "../providers/google/auth.server";
import { vertexProvider, estimateVertexCostAud } from "../providers/google/vertex.server";
import { bigQueryProvider } from "../providers/google/bigquery.server";
import { cloudStorageProvider, uploadObject } from "../providers/google/storage.server";
import type { UploadIntent } from "../storage-layout";

import type { ModelProvider, ObjectStoreProvider, WarehouseProvider } from "../providers/types";
import { isAllowedModel, isModelPurpose } from "../providers/types";
import { invalidateBudgetSnapshot, setBudgetSnapshot } from "./enforcement.server";
import {
  emitBudgetUpdated, emitCallOutcome, emitIntegrationTested, emitIntegrationToggled,
} from "./cloud-events.server";


type Sb = { from: (t: string) => any; rpc: (n: string, a: unknown) => any };

/**
 * Check history and test results are evidence, so only the server writes them:
 * the database refuses these writes from a signed-in caller. Every caller of
 * the functions below has already passed `requireCloudAdmin`.
 */
async function evidenceWriter(): Promise<{ from: (t: string) => any }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as { from: (t: string) => any };
}

export async function requireCloudAdmin(supabase: Sb, userId: string): Promise<void> {
  const { data: isAdmin, error: adminError } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!adminError && isAdmin === true) return;
  const { data: isOwner, error: ownerError } = await supabase.rpc("has_role", { _user_id: userId, _role: "owner" });
  if (ownerError || isOwner !== true) throw new Error("Forbidden: admin or owner role required for cloud integrations.");
}

// ---------------------------------------------------------------- settings

export async function readBudgetSettings(supabase: Sb): Promise<CloudBudgetSettings> {
  const { data } = await supabase.from("cloud_budget_settings").select("*").limit(1).maybeSingle();
  if (!data) return { ...DEFAULT_BUDGET_SETTINGS };
  return {
    promotional_credit_aud: Number(data.promotional_credit_aud ?? 0),
    promotional_credit_expires_on: data.promotional_credit_expires_on ?? null,
    daily_budget_aud: Number(data.daily_budget_aud ?? 5),
    monthly_budget_aud: Number(data.monthly_budget_aud ?? 60),
    vertex_per_request_ceiling_aud: Number(data.vertex_per_request_ceiling_aud ?? 0.25),
    bigquery_max_bytes_billed: Number(data.bigquery_max_bytes_billed ?? 1_073_741_824),
    cloud_run_max_instances: Number(data.cloud_run_max_instances ?? 2),
    storage_ceiling_gb: Number(data.storage_ceiling_gb ?? 20),
    human_approval_threshold_aud: Number(data.human_approval_threshold_aud ?? 1),
    emergency_disable: Boolean(data.emergency_disable),
  };
}

export async function writeBudgetSettings(
  supabase: Sb,
  patch: Partial<CloudBudgetSettings>,
  actorUserId: string | null = null,
): Promise<CloudBudgetSettings> {
  // Validate the EFFECTIVE settings (current row + patch), so a partial patch is
  // never judged against unrelated defaults and cross-field rules stay truthful.
  // Only the documented budget fields may be written; everything else is dropped.
  const allowed = new Set(Object.keys(DEFAULT_BUDGET_SETTINGS));
  patch = Object.fromEntries(
    Object.entries(patch ?? {}).filter(([k]) => allowed.has(k)),
  ) as Partial<CloudBudgetSettings>;
  if (Object.keys(patch).length === 0) throw new Error("No budget settings were supplied.");
  const current = await readBudgetSettings(supabase);
  const errors = validateBudgetSettings({ ...current, ...patch });
  if (errors.length > 0) throw new Error(errors.join(" "));
  const { data: existing } = await supabase.from("cloud_budget_settings").select("id").limit(1).maybeSingle();
  if (!existing) {
    await supabase.from("cloud_budget_settings").insert({ singleton: true, ...patch });
  } else {
    const { error } = await supabase.from("cloud_budget_settings").update(patch).eq("id", existing.id);
    if (error) throw new Error(error.message);
  }
  // New limits must bind immediately, not after the snapshot TTL.
  invalidateBudgetSnapshot();
  await emitBudgetUpdated(Object.keys(patch), actorUserId);
  return readBudgetSettings(supabase);
}

/** Hand the adapters the settings this request already paid to read. */
export function publishEnforcementSnapshot(
  rows: CloudIntegrationRow[],
  settings: CloudBudgetSettings,
  spend: { spentTodayAud: number; spentThisMonthAud: number },
): void {
  const enabled: Partial<Record<CloudServiceKey, boolean>> = {};
  for (const r of rows) enabled[r.service_key] = Boolean(r.enabled);
  setBudgetSnapshot({
    settings,
    spentTodayAud: spend.spentTodayAud,
    spentThisMonthAud: spend.spentThisMonthAud,
    enabled,
  });
}


// ------------------------------------------------------------ integrations

/** Ensure every manifest entry has a runtime row. Doctrine is the seed. */
export async function ensureIntegrationRows(supabase: Sb): Promise<CloudIntegrationRow[]> {
  const { data } = await supabase.from("cloud_integrations").select("*");
  const rows = (data ?? []) as CloudIntegrationRow[];
  const have = new Set(rows.map((r) => r.service_key));
  const missing = CLOUD_INTEGRATIONS.filter((d) => !have.has(d.key)).map((d) => ({
    service_key: d.key,
    provider: d.provider,
    region: d.region,
    enabled: d.key === "google_maps",
    status: "not_configured" as ConnectionStatus,
    auth_method: d.authMethod,
    monthly_budget_aud: d.monthlyBudgetAud,
    human_approval_required: true,
    notes: d.notes,
  }));
  if (missing.length > 0) {
    await supabase.from("cloud_integrations").insert(missing);
    const { data: refreshed } = await supabase.from("cloud_integrations").select("*");
    return (refreshed ?? []) as CloudIntegrationRow[];
  }
  return rows;
}

function envMap(def: CloudIntegrationDefinition): Record<string, boolean> {
  const all = [...def.requiredEnvVars, ...(def.gatewayEnvVars ?? []), ...def.optionalEnvVars];
  return Object.fromEntries(envPresence(all).map((e) => [e.name, e.present]));
}

function deriveStatus(def: CloudIntegrationDefinition, row: CloudIntegrationRow | null, env: Record<string, boolean>): ConnectionStatus {
  if (row && !row.enabled) return "disabled";
  const gateway = def.gatewayEnvVars ?? [];
  const viaGateway = gateway.length > 0 && gateway.every((n) => env[n]);
  const missing = !viaGateway && def.requiredEnvVars.some((n) => !env[n]);
  if (missing) return "not_configured";
  if (!row?.last_test_at) return "configured";
  return row.last_error ? "failing" : "healthy";
}

export function buildIntegrationViews(rows: CloudIntegrationRow[]): CloudIntegrationView[] {
  return CLOUD_INTEGRATIONS.map((def) => {
    const row = rows.find((r) => r.service_key === def.key) ?? null;
    const env = envMap(def);
    const status = deriveStatus(def, row, env);
    return {
      definition: def,
      row,
      // Gateway names are shown as present-but-not-required so a connector-backed
      // path reads honestly instead of looking unconfigured.
      envStatus: [
        ...new Set([...def.requiredEnvVars, ...(def.gatewayEnvVars ?? []), ...def.optionalEnvVars]),
      ].map((name) => ({
        name,
        present: Boolean(env[name]),
        required: def.requiredEnvVars.includes(name),
      })),
      setupProgress: setupProgress(def, env, Boolean(row?.last_success_at)),
      status,
    };
  });
}

// ------------------------------------------------------------------ spend

export interface SpendRollup {
  spentTodayAud: number;
  spentThisMonthAud: number;
  byService: { service_key: string; aud: number; calls: number }[];
}

export async function readSpendRollup(supabase: Sb, now = new Date()): Promise<SpendRollup> {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const { data } = await supabase
    .from("cloud_usage_events")
    .select("service_key,estimated_cost_aud,occurred_at")
    .gte("occurred_at", monthStart);

  const rows = (data ?? []) as { service_key: string; estimated_cost_aud: number; occurred_at: string }[];
  const byService = new Map<string, { aud: number; calls: number }>();
  let spentTodayAud = 0;
  let spentThisMonthAud = 0;
  for (const r of rows) {
    const aud = Number(r.estimated_cost_aud ?? 0);
    spentThisMonthAud += aud;
    if (r.occurred_at >= dayStart) spentTodayAud += aud;
    const agg = byService.get(r.service_key) ?? { aud: 0, calls: 0 };
    agg.aud += aud;
    agg.calls += 1;
    byService.set(r.service_key, agg);
  }
  return {
    spentTodayAud: round(spentTodayAud),
    spentThisMonthAud: round(spentThisMonthAud),
    byService: [...byService.entries()].map(([service_key, v]) => ({ service_key, aud: round(v.aud), calls: v.calls })),
  };
}

export interface UsageRecord {
  service_key: CloudServiceKey;
  purpose: string;
  model?: string | null;
  attribution: CloudSpendAttribution;
  input_tokens?: number;
  output_tokens?: number;
  bytes_processed?: number;
  estimated_cost_aud: number;
  latency_ms?: number | null;
  success: boolean;
  error_code?: string | null;
}

/** Doctrine: no spend without an event. Every billable action lands here. */
export async function recordUsage(_supabase: Sb, u: UsageRecord): Promise<void> {
  // The usage ledger gates spending, so the server writes it, never the caller's session.
  const ledger = await evidenceWriter();
  await ledger.from("cloud_usage_events").insert({
    service_key: u.service_key,
    provider: "google_cloud",
    purpose: u.purpose,
    model: u.model ?? null,
    mission_id: u.attribution.missionId ?? null,
    actor_user_id: u.attribution.actorUserId ?? null,
    input_tokens: u.input_tokens ?? 0,
    output_tokens: u.output_tokens ?? 0,
    bytes_processed: u.bytes_processed ?? 0,
    estimated_cost_aud: u.estimated_cost_aud,
    latency_ms: u.latency_ms ?? null,
    success: u.success,
    error_code: u.error_code ?? null,
  });
  // The usage table is the ledger; the spine is how every other registry
  // learns that Atlas spent — or refused to spend — on its behalf.
  await emitCallOutcome({
    serviceKey: u.service_key,
    purpose: u.purpose,
    model: u.model ?? null,
    estimatedCostAud: u.estimated_cost_aud,
    success: u.success,
    errorCode: u.error_code ?? null,
    actorUserId: u.attribution.actorUserId ?? null,
    missionId: u.attribution.missionId ?? null,
  });
}

// ------------------------------------------------------------ health check

const PROVIDERS: Partial<Record<CloudServiceKey, ModelProvider | WarehouseProvider | ObjectStoreProvider>> = {
  vertex_ai: vertexProvider,
  bigquery: bigQueryProvider,
  cloud_storage: cloudStorageProvider,
};

/**
 * Services with no ModelProvider/Warehouse/ObjectStore shape but a genuine,
 * cheap read-only reachability probe. Loaded lazily: no credential is touched
 * unless a check actually runs.
 */
const DIRECT_PROBES: Partial<Record<CloudServiceKey, () => Promise<{ ok: boolean; latencyMs: number; detail: string }>>> = {
  secret_manager: async () => {
    const m = await import("../providers/google/secretmanager.server");
    return m.secretManagerHealthCheck();
  },
  google_drive: async () => {
    const m = await import("../../provenance-intake/drive-readonly.server");
    return m.driveHealthCheck();
  },
};

export interface HealthOutcome {
  service_key: CloudServiceKey;
  ok: boolean;
  latencyMs: number | null;
  detail: string;
  errorCode: string | null;
}

export async function runHealthCheck(
  supabase: Sb,
  serviceKey: CloudServiceKey,
  actorUserId: string | null,
): Promise<HealthOutcome> {
  const def = getCloudIntegration(serviceKey);
  if (!def) throw new Error(`Unknown cloud service '${serviceKey}'.`);

  let outcome: HealthOutcome;
  const provider = PROVIDERS[serviceKey];
  const directProbe = DIRECT_PROBES[serviceKey];
  if (directProbe) {
    try {
      const r = await directProbe();
      outcome = {
        service_key: serviceKey,
        ok: r.ok,
        latencyMs: r.latencyMs,
        detail: redact(r.detail),
        errorCode: r.ok ? null : r.detail,
      };
    } catch (e) {
      outcome = {
        service_key: serviceKey,
        ok: false,
        latencyMs: null,
        detail: isCloudError(e) ? `${e.detail.code} (${e.detail.stage})` : redact(String(e)).slice(0, 200),
        errorCode: isCloudError(e) ? e.detail.code : "unknown",
      };
    }
  } else if (!provider) {
    // Cloud Run and Maps are checked by configuration presence, not by a call.
    const env = envMap(def);
    const missing = def.requiredEnvVars.filter((n) => !env[n]);
    outcome = {
      service_key: serviceKey,
      ok: missing.length === 0,
      latencyMs: 0,
      detail: missing.length === 0 ? "configuration present" : `missing: ${missing.join(", ")}`,
      errorCode: missing.length === 0 ? null : "missing_credentials",
    };
  } else {
    try {
      const r = await provider.healthCheck();
      outcome = {
        service_key: serviceKey,
        ok: r.ok,
        latencyMs: r.latencyMs,
        detail: redact(r.detail),
        errorCode: r.ok ? null : r.detail,
      };
    } catch (e) {
      outcome = {
        service_key: serviceKey,
        ok: false,
        latencyMs: null,
        detail: isCloudError(e) ? `${e.detail.code} (${e.detail.stage})` : redact(String(e)).slice(0, 200),
        errorCode: isCloudError(e) ? e.detail.code : "unknown",
      };
    }
  }

  const evidence = await evidenceWriter();
  await evidence.from("cloud_health_checks").insert({
    service_key: outcome.service_key,
    ok: outcome.ok,
    latency_ms: outcome.latencyMs,
    detail: outcome.detail,
    error_code: outcome.errorCode,
    checked_by: actorUserId,
  });

  const now = new Date().toISOString();
  await evidence
    .from("cloud_integrations")
    .update({
      status: outcome.ok ? "healthy" : "failing",
      last_test_at: now,
      ...(outcome.ok ? { last_success_at: now, last_error: null } : { last_error: outcome.detail }),
      auth_method: serviceKey === "google_maps" ? "connector_gateway" : authMethodInUse(),
    })
    .eq("service_key", serviceKey);

  await emitIntegrationTested(serviceKey, outcome, actorUserId);
  return outcome;
}

// -------------------------------------------------------- governed invoke

export interface GovernedModelInput {
  model: string;
  purpose: string;
  systemInstruction: string;
  userContent: string;
  maxOutputTokens: number;
  responseSchema?: Record<string, unknown>;
  attribution: CloudSpendAttribution;
  approvedByHuman?: boolean;
}

/**
 * The only sanctioned path to a model. Order is deliberate:
 * enabled → purpose → allow-list → estimate → budget → call → record.
 */
export async function invokeGovernedModel(supabase: Sb, input: GovernedModelInput) {
  if (!isModelPurpose(input.purpose)) {
    throw new Error(`'${input.purpose}' is not a declared Atlas model purpose.`);
  }
  if (!isAllowedModel(input.model)) {
    throw new Error(`Model '${input.model}' is not on the Atlas allow-list.`);
  }

  const rows = await ensureIntegrationRows(supabase);
  const row = rows.find((r) => r.service_key === "vertex_ai");
  if (!row?.enabled) {
    // A kill-switch refusal is still a governed refusal: ledger it and tell
    // the spine, otherwise the switch is invisible to every other registry.
    await recordUsage(supabase, {
      service_key: "vertex_ai",
      purpose: input.purpose,
      model: input.model,
      attribution: input.attribution,
      estimated_cost_aud: 0,
      success: false,
      error_code: "integration_disabled",
    });
    throw new Error("Vertex AI is not enabled in the Atlas cloud console (integration_disabled).");
  }

  const settings = await readBudgetSettings(supabase);
  const spend = await readSpendRollup(supabase);
  publishEnforcementSnapshot(rows, settings, spend);
  const inputTokens = estimateTokens(input.systemInstruction + input.userContent);
  const estimatedAud = estimateVertexCostAud(input.model, inputTokens, input.maxOutputTokens);



  const assessment = assessSpend(
    {
      service: "vertex_ai",
      estimatedAud,
      spentTodayAud: spend.spentTodayAud,
      spentThisMonthAud: spend.spentThisMonthAud,
      ...(input.approvedByHuman !== undefined ? { approvedByHuman: input.approvedByHuman } : {}),
    },
    settings,
  );
  if (assessment.verdict !== "allow") {
    await recordUsage(supabase, {
      service_key: "vertex_ai",
      purpose: input.purpose,
      model: input.model,
      attribution: input.attribution,
      estimated_cost_aud: 0,
      success: false,
      error_code: assessment.verdict === "deny" ? "budget_exhausted" : "human_approval_required",
    });
    throw new Error(`${assessment.verdict === "deny" ? "Refused" : "Approval required"}: ${assessment.reason}`);
  }

  try {
    const result = await vertexProvider.generateStructured({
      model: input.model,
      systemInstruction: input.systemInstruction,
      userContent: input.userContent,
      temperature: 0.2,
      maxOutputTokens: input.maxOutputTokens,
      ...(input.responseSchema ? { responseSchema: input.responseSchema } : {}),
      attribution: input.attribution,
      costCeilingAud: settings.vertex_per_request_ceiling_aud,
      ...(input.approvedByHuman !== undefined ? { approvedByHuman: input.approvedByHuman } : {}),
      timeoutMs: 60_000,

      retry: { attempts: 1, backoffMs: 500 },
    });
    await recordUsage(supabase, {
      service_key: "vertex_ai",
      purpose: input.purpose,
      model: input.model,
      attribution: input.attribution,
      input_tokens: result.usage.inputTokensEstimated,
      output_tokens: result.usage.outputTokens,
      estimated_cost_aud: result.usage.estimatedCostAud,
      latency_ms: result.usage.latencyMs,
      success: true,
    });
    return result;
  } catch (e) {
    await recordUsage(supabase, {
      service_key: "vertex_ai",
      purpose: input.purpose,
      model: input.model,
      attribution: input.attribution,
      estimated_cost_aud: 0,
      success: false,
      error_code: isCloudError(e) ? e.detail.code : "unknown",
    });
    throw new Error(isCloudError(e) ? `${e.detail.code} (${e.detail.stage})` : redact(String(e)).slice(0, 200));
  }
}

export async function runGovernedQuery(
  supabase: Sb,
  input: { sql: string; dryRun: boolean; attribution: CloudSpendAttribution },
) {
  const rows = await ensureIntegrationRows(supabase);
  const row = rows.find((r) => r.service_key === "bigquery");
  const settings = await readBudgetSettings(supabase);
  const blocked = !row?.enabled
    ? "integration_disabled"
    : settings.emergency_disable
      ? "emergency_disabled"
      : null;
  if (blocked) {
    // Ledger and emit before refusing: the switch must be visible on the spine.
    await recordUsage(supabase, {
      service_key: "bigquery",
      purpose: input.attribution.purpose,
      attribution: input.attribution,
      estimated_cost_aud: 0,
      success: false,
      error_code: blocked,
    });
    throw new Error(
      blocked === "integration_disabled"
        ? "BigQuery is not enabled in the Atlas cloud console (integration_disabled)."
        : "Emergency disable switch is on (emergency_disabled).",
    );
  }
  publishEnforcementSnapshot(rows, settings, await readSpendRollup(supabase));


  try {
    const result = await bigQueryProvider.query({
      sql: input.sql,
      maxBytesBilled: settings.bigquery_max_bytes_billed,
      dryRun: input.dryRun,
      timeoutMs: 30_000,
      attribution: input.attribution,
    });
    await recordUsage(supabase, {
      service_key: "bigquery",
      purpose: input.attribution.purpose,
      attribution: input.attribution,
      bytes_processed: result.bytesProcessed,
      estimated_cost_aud: input.dryRun ? 0 : result.estimatedCostAud,
      success: true,
    });
    return result;
  } catch (e) {
    await recordUsage(supabase, {
      service_key: "bigquery",
      purpose: input.attribution.purpose,
      attribution: input.attribution,
      estimated_cost_aud: 0,
      success: false,
      error_code: isCloudError(e) ? e.detail.code : "unknown",
    });
    throw new Error(isCloudError(e) ? `${e.detail.code} (${e.detail.stage})` : redact(String(e)).slice(0, 200));
  }
}

/** Human act: switch an integration on or off. Recorded, never inferred. */
export async function setIntegrationEnabled(
  supabase: Sb,
  serviceKey: CloudServiceKey,
  enabled: boolean,
  actorUserId: string | null,
): Promise<CloudIntegrationRow> {
  const def = getCloudIntegration(serviceKey);
  if (!def) throw new Error(`Unknown cloud service '${serviceKey}'.`);
  await ensureIntegrationRows(supabase);

  if (enabled) {
    const env = envMap(def);
    const missing = def.requiredEnvVars.filter((n) => !env[n]);
    if (missing.length > 0) {
      throw new Error(`Cannot enable ${def.name}: missing configuration (${missing.join(", ")}).`);
    }
  }

  const { data, error } = await supabase
    .from("cloud_integrations")
    .update({
      enabled,
      status: enabled ? "configured" : "disabled",
      auth_method: serviceKey === "google_maps" ? "connector_gateway" : authMethodInUse(),
      ...(enabled ? {} : { last_error: null }),
    })
    .eq("service_key", serviceKey)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);

  await (await evidenceWriter()).from("cloud_health_checks").insert({
    service_key: serviceKey,
    ok: enabled,
    latency_ms: 0,
    detail: enabled ? "enabled by operator" : "disabled by operator",
    error_code: enabled ? null : "integration_disabled",
    checked_by: actorUserId,
  });

  // A kill switch must bind on the very next call.
  invalidateBudgetSnapshot();
  await emitIntegrationToggled(serviceKey, enabled, actorUserId);
  return data as CloudIntegrationRow;


}

export interface ModelTestOutcome {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostAud: number;
  latencyMs: number;
}

/** Test interface: the smallest possible governed model call. */
export async function runModelTest(
  supabase: Sb,
  input: { model: string; prompt: string; structured: boolean },
  actorUserId: string | null,
): Promise<ModelTestOutcome> {
  const schema = {
    type: "object",
    properties: {
      summary: { type: "string" },
      confidence: { type: "number" },
    },
    required: ["summary", "confidence"],
  } as Record<string, unknown>;

  const result = await invokeGovernedModel(supabase, {
    model: input.model,
    purpose: "health_check",
    systemInstruction:
      "You are the Atlas connectivity probe. Answer in one short sentence. Contribute no facts of your own.",
    userContent: input.prompt,
    maxOutputTokens: 256,
    ...(input.structured ? { responseSchema: schema } : {}),
    attribution: { purpose: "health_check", actorUserId },
  });

  return {
    text: result.text.slice(0, 2000),
    model: result.usage.model,
    inputTokens: result.usage.inputTokensEstimated,
    outputTokens: result.usage.outputTokens,
    estimatedCostAud: result.usage.estimatedCostAud,
    latencyMs: result.usage.latencyMs,
  };
}

export interface QueryTestOutcome {
  rows: string;
  rowCount: number;
  bytesProcessed: number;
  estimatedCostAud: number;
  dryRun: boolean;
}

/** Serialisable wrapper: rows are returned as JSON text, never loose unknowns. */
export async function runGovernedQueryForConsole(
  supabase: Sb,
  input: { sql: string; dryRun: boolean; attribution: CloudSpendAttribution },
): Promise<QueryTestOutcome> {
  const r = await runGovernedQuery(supabase, input);
  return {
    rows: JSON.stringify(r.rows.slice(0, 50)),
    rowCount: r.rows.length,
    bytesProcessed: r.bytesProcessed,
    estimatedCostAud: r.estimatedCostAud,
    dryRun: r.dryRun,
  };
}

// ------------------------------------------------------- governed storage

/**
 * The only sanctioned path to the object store. Storage is billable in bytes
 * held rather than per call, but doctrine is unchanged: no access without a
 * ledger row and a spine event, accepted or refused.
 */
export async function storeGovernedObject(
  supabase: Sb,
  input: { intent: UploadIntent; body: ArrayBuffer | Uint8Array | string; attribution: CloudSpendAttribution },
): Promise<{ objectPath: string; sizeBytes: number }> {
  const rows = await ensureIntegrationRows(supabase);
  const settings = await readBudgetSettings(supabase);
  const blocked = storageBlockReason(rows, settings);
  if (blocked) {
    await recordUsage(supabase, {
      service_key: "cloud_storage",
      purpose: input.attribution.purpose,
      attribution: input.attribution,
      estimated_cost_aud: 0,
      success: false,
      error_code: blocked,
    });
    throw new Error(storageBlockMessage(blocked));
  }
  publishEnforcementSnapshot(rows, settings, await readSpendRollup(supabase));

  try {
    const result = await uploadObject(input.intent, input.body);
    await recordUsage(supabase, {
      service_key: "cloud_storage",
      purpose: input.attribution.purpose,
      attribution: input.attribution,
      bytes_processed: result.sizeBytes,
      estimated_cost_aud: 0,
      success: true,
    });
    return result;
  } catch (e) {
    await recordUsage(supabase, {
      service_key: "cloud_storage",
      purpose: input.attribution.purpose,
      attribution: input.attribution,
      estimated_cost_aud: 0,
      success: false,
      error_code: isCloudError(e) ? e.detail.code : "unknown",
    });
    throw new Error(isCloudError(e) ? `${e.detail.code} (${e.detail.stage})` : redact(String(e)).slice(0, 200));
  }
}

/** Short-lived read access to a stored object, governed and recorded. */
export async function issueGovernedReadUrl(
  supabase: Sb,
  input: { objectPath: string; expiresInSeconds: number; attribution: CloudSpendAttribution },
): Promise<{ url: string }> {
  const rows = await ensureIntegrationRows(supabase);
  const settings = await readBudgetSettings(supabase);
  const blocked = storageBlockReason(rows, settings);
  if (blocked) {
    await recordUsage(supabase, {
      service_key: "cloud_storage",
      purpose: input.attribution.purpose,
      attribution: input.attribution,
      estimated_cost_aud: 0,
      success: false,
      error_code: blocked,
    });
    throw new Error(storageBlockMessage(blocked));
  }
  publishEnforcementSnapshot(rows, settings, await readSpendRollup(supabase));

  try {
    const url = await cloudStorageProvider.signedReadUrl(input.objectPath, input.expiresInSeconds);
    await recordUsage(supabase, {
      service_key: "cloud_storage",
      purpose: input.attribution.purpose,
      attribution: input.attribution,
      estimated_cost_aud: 0,
      success: true,
    });
    return { url };
  } catch (e) {
    await recordUsage(supabase, {
      service_key: "cloud_storage",
      purpose: input.attribution.purpose,
      attribution: input.attribution,
      estimated_cost_aud: 0,
      success: false,
      error_code: isCloudError(e) ? e.detail.code : "unknown",
    });
    throw new Error(isCloudError(e) ? `${e.detail.code} (${e.detail.stage})` : redact(String(e)).slice(0, 200));
  }
}

function storageBlockReason(
  rows: CloudIntegrationRow[],
  settings: CloudBudgetSettings,
): "integration_disabled" | "emergency_disabled" | null {
  const row = rows.find((r) => r.service_key === "cloud_storage");
  if (!row?.enabled) return "integration_disabled";
  if (settings.emergency_disable) return "emergency_disabled";
  return null;
}

function storageBlockMessage(reason: "integration_disabled" | "emergency_disabled"): string {
  return reason === "integration_disabled"
    ? "Cloud Storage is not enabled in the Atlas cloud console (integration_disabled)."
    : "Emergency disable switch is on (emergency_disabled).";
}

function round(n: number, dp = 4): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

// ------------------------------------------------- connectivity sweep

export interface SweepItem extends IntegrationConnectivity {
  /** Whether Atlas holds an enabled runtime row for the integration. */
  enabled: boolean;
  status: ConnectionStatus;
  /** Null when no probe was attempted — absence stays typed. */
  health: HealthOutcome | null;
}

export interface ConnectivitySweep {
  checkedAt: string;
  items: SweepItem[];
  summary: ConnectivitySummary;
}

/**
 * End-to-end connectivity pass over every declared integration. Probes only
 * where required configuration is actually present; everything else stays
 * fail-closed with exact, named blockers. No secret value is ever returned.
 */
export async function runConnectivitySweep(
  supabase: Sb,
  actorUserId: string | null,
): Promise<ConnectivitySweep> {
  const rows = await ensureIntegrationRows(supabase);
  const views = buildIntegrationViews(rows);
  const items: SweepItem[] = [];

  for (const def of CLOUD_INTEGRATIONS) {
    const assessment = assessIntegrationConnectivity(def, envMap(def));
    const view = views.find((v) => v.definition.key === def.key);
    const enabled = Boolean(view?.row?.enabled);
    // Steward disablement is governance, not transport. A present credential
    // never overrides it, and the sweep never flips the runtime row.
    const governed = !enabled
      ? {
          ...assessment,
          blockers: [
            ...assessment.blockers,
            "disabled in the Atlas cloud console — a steward must enable this integration before any probe runs",
          ],
        }
      : assessment;
    const health =
      enabled && assessment.probe === "callable"
        ? await runHealthCheck(supabase, def.key, actorUserId)
        : null;
    items.push({
      ...governed,
      enabled,
      status: health ? (health.ok ? "healthy" : "failing") : (view?.status ?? "not_configured"),
      health,
    });
  }

  return {
    checkedAt: new Date().toISOString(),
    items,
    summary: summariseConnectivity(items),
  };
}
