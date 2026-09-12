// Atlas Cloud Integrations — provider-agnostic types.
//
// Google Cloud is an ADAPTER, never a hard dependency. Every type in this file
// describes a capability Atlas needs; the `provider` discriminator names who
// currently satisfies it. Swapping provider must not require touching callers.

export type CloudProvider = "google_cloud" | "aws" | "azure" | "self_hosted" | "lovable";

export type CloudServiceKey =
  | "vertex_ai"
  | "bigquery"
  | "cloud_run"
  | "cloud_storage"
  | "secret_manager"
  | "google_drive"
  | "google_maps";

export type ConnectionStatus =
  | "not_configured"   // required env vars absent
  | "configured"       // env present, never tested
  | "healthy"          // last test succeeded
  | "degraded"         // last test succeeded with warnings
  | "failing"          // last test failed
  | "disabled";        // explicitly switched off by a human

export type AuthMethod =
  | "workload_identity"        // preferred on Cloud Run
  | "service_account_key"      // development only, server-side only
  | "connector_gateway"        // Lovable connector proxy (Maps)
  | "none";

export type PermissionScope = "read" | "write" | "admin";

/** A single required Google Cloud API, with the console path to enable it. */
export interface RequiredApi {
  /** e.g. aiplatform.googleapis.com */
  service: string;
  label: string;
  /** True when Atlas cannot enable it itself and a human must act. */
  manual: boolean;
}

export interface IamRolePlan {
  role: string;
  purpose: string;
  scope: PermissionScope;
}

/** Static definition — the doctrine of an integration. Seeded, not user data. */
export interface CloudIntegrationDefinition {
  key: CloudServiceKey;
  name: string;
  provider: CloudProvider;
  /** Which Atlas capability interface this satisfies. */
  capability:
    | "model"
    | "warehouse"
    | "compute"
    | "object_store"
    | "geospatial"
    | "secret_store"
    | "provenance_source";
  description: string;
  region: string;
  authMethod: AuthMethod;
  requiredApis: RequiredApi[];
  requiredEnvVars: string[];
  /**
   * Alternative satisfaction path: when every one of these is present, the
   * capability is reachable through the Lovable connector gateway and the
   * service-account requirement above does not apply.
   */
  gatewayEnvVars?: string[];
  optionalEnvVars: string[];
  serviceAccountId: string;
  iamRoles: IamRolePlan[];
  /** Conservative default monthly allocation in AUD. */
  monthlyBudgetAud: number;
  /** Spend above this (AUD, per action) needs a human. */
  humanApprovalAboveAud: number;
  /** Steps Atlas cannot perform. Shown verbatim in the setup console. */
  manualConsoleSteps: string[];
  notes: string;
}

/** Mutable runtime record, stored in public.cloud_integrations. */
export interface CloudIntegrationRow {
  id: string;
  service_key: CloudServiceKey;
  provider: CloudProvider;
  project_id: string | null;
  region: string | null;
  enabled: boolean;
  status: ConnectionStatus;
  auth_method: AuthMethod;
  service_account_email: string | null;
  permission_scope: PermissionScope;
  monthly_budget_aud: number;
  estimated_month_spend_aud: number;
  human_approval_required: boolean;
  last_test_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  notes: string | null;
  updated_at: string;
}

/** Merged view handed to the console: doctrine + runtime + env presence. */
export interface CloudIntegrationView {
  definition: CloudIntegrationDefinition;
  row: CloudIntegrationRow | null;
  /** Presence only. Values are NEVER included. */
  envStatus: { name: string; present: boolean; required: boolean }[];
  setupProgress: number; // 0..1
  status: ConnectionStatus;
}

export interface CloudHealthCheck {
  id: string;
  service_key: CloudServiceKey;
  ok: boolean;
  latency_ms: number | null;
  detail: string | null;
  error_code: string | null;
  checked_at: string;
}

/** Cost governance settings — one row, conservative defaults. */
export interface CloudBudgetSettings {
  promotional_credit_aud: number;
  promotional_credit_expires_on: string | null;
  daily_budget_aud: number;
  monthly_budget_aud: number;
  vertex_per_request_ceiling_aud: number;
  bigquery_max_bytes_billed: number;
  cloud_run_max_instances: number;
  storage_ceiling_gb: number;
  human_approval_threshold_aud: number;
  emergency_disable: boolean;
}

export const DEFAULT_BUDGET_SETTINGS: CloudBudgetSettings = {
  promotional_credit_aud: 0,
  promotional_credit_expires_on: null,
  daily_budget_aud: 5,
  monthly_budget_aud: 60,
  vertex_per_request_ceiling_aud: 0.25,
  bigquery_max_bytes_billed: 1_073_741_824, // 1 GiB
  cloud_run_max_instances: 2,
  storage_ceiling_gb: 20,
  human_approval_threshold_aud: 1,
  emergency_disable: false,
};

/** Every billable action must carry one of these. Doctrine: no spend without an event. */
export interface CloudSpendAttribution {
  purpose: string;
  missionId?: string;
  researchSessionId?: string;
  actorUserId?: string | null;
  agentId?: string;
}
