// Atlas Cloud — integration manifest (doctrine, not user data).
//
// Seeded into public.cloud_integrations. Anything a human must do inside the
// Google Cloud Console is stated verbatim here so the setup console can show
// it without a second source of truth.

import type { CloudIntegrationDefinition } from "./types";

const PROJECT_ENV = "GOOGLE_CLOUD_PROJECT";
const REGION_ENV = "GOOGLE_CLOUD_REGION";
const AUTH_ENV = "GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON";
const DEFAULT_REGION = "australia-southeast1";

export const CLOUD_INTEGRATIONS: CloudIntegrationDefinition[] = [
  {
    key: "vertex_ai",
    name: "Vertex AI (Gemini)",
    provider: "google_cloud",
    capability: "model",
    description:
      "Structured generation, summarisation, entity/event/relationship extraction and evidence classification for Steward Research. Reasons beside Atlas; never a source of truth.",
    region: DEFAULT_REGION,
    authMethod: "service_account_key",
    requiredApis: [
      { service: "aiplatform.googleapis.com", label: "Vertex AI API", manual: true },
      { service: "secretmanager.googleapis.com", label: "Secret Manager API", manual: true },
    ],
    requiredEnvVars: [PROJECT_ENV, REGION_ENV, AUTH_ENV],
    optionalEnvVars: ["VERTEX_DEFAULT_MODEL", "VERTEX_EMBEDDING_MODEL"],
    serviceAccountId: "atlas-vertex-invoker",
    iamRoles: [
      { role: "roles/aiplatform.user", purpose: "Invoke Gemini models for prediction", scope: "write" },
      { role: "roles/secretmanager.secretAccessor", purpose: "Read runtime credentials on Cloud Run", scope: "read" },
    ],
    monthlyBudgetAud: 25,
    humanApprovalAboveAud: 1,
    manualConsoleSteps: [
      "APIs & Services → Enable APIs → enable 'Vertex AI API' and 'Secret Manager API'.",
      "IAM & Admin → Service Accounts → create 'atlas-vertex-invoker'.",
      "Grant that service account roles/aiplatform.user on the project only (no project-wide editor).",
      "Create a JSON key ONLY for local development; on Cloud Run attach the service account instead and delete the key.",
      "Store the JSON key in Atlas as the GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON secret — never commit it.",
    ],
    notes: "Model choice is server-side only. The public frontend cannot select a model.",
  },
  {
    key: "bigquery",
    name: "BigQuery",
    provider: "google_cloud",
    capability: "warehouse",
    description:
      "Analytical warehouse for exported Atlas events, research artefacts and cost telemetry. Ingestion is explicit — operational data never flows automatically.",
    region: "australia-southeast1",
    authMethod: "service_account_key",
    requiredApis: [{ service: "bigquery.googleapis.com", label: "BigQuery API", manual: true }],
    requiredEnvVars: [PROJECT_ENV, AUTH_ENV],
    gatewayEnvVars: [PROJECT_ENV, "LOVABLE_API_KEY", "BIGQUERY_API_KEY"],
    optionalEnvVars: ["LOVABLE_API_KEY", "BIGQUERY_API_KEY", "BIGQUERY_LOCATION", "BIGQUERY_DATASET_PREFIX"],
    serviceAccountId: "atlas-bigquery-worker",
    iamRoles: [
      { role: "roles/bigquery.jobUser", purpose: "Run query jobs billed to the Atlas project", scope: "write" },
      { role: "roles/bigquery.dataViewer", purpose: "Read Atlas datasets", scope: "read" },
      { role: "roles/bigquery.dataEditor", purpose: "Write only to atlas_* datasets (grant at dataset level)", scope: "write" },
    ],
    monthlyBudgetAud: 15,
    humanApprovalAboveAud: 1,
    manualConsoleSteps: [
      "APIs & Services → enable 'BigQuery API'.",
      "IAM & Admin → Service Accounts → create 'atlas-bigquery-worker'.",
      "Grant roles/bigquery.jobUser at project level.",
      "Create the atlas_* datasets in australia-southeast1, then grant dataEditor at DATASET level only.",
      "Billing → Budgets & alerts → create a budget alert covering BigQuery.",
    ],
    notes: "Every query sends maximumBytesBilled. Exploration runs dryRun first.",
  },
  {
    key: "cloud_run",
    name: "Cloud Run",
    provider: "google_cloud",
    capability: "compute",
    description:
      "Deployment target for the Atlas worker boundaries (Vertex worker, BigQuery export, document processing, scheduled research, health checks). Prepared, not deployed.",
    region: DEFAULT_REGION,
    authMethod: "workload_identity",
    requiredApis: [
      { service: "run.googleapis.com", label: "Cloud Run Admin API", manual: true },
      { service: "cloudbuild.googleapis.com", label: "Cloud Build API", manual: true },
      { service: "artifactregistry.googleapis.com", label: "Artifact Registry API", manual: true },
    ],
    requiredEnvVars: [PROJECT_ENV, REGION_ENV],
    optionalEnvVars: ["ARTIFACT_REGISTRY_REPO", "CLOUD_RUN_INVOKER_AUDIENCE"],
    serviceAccountId: "atlas-run-worker",
    iamRoles: [
      { role: "roles/run.invoker", purpose: "Invoke private Atlas services", scope: "write" },
      { role: "roles/artifactregistry.writer", purpose: "Push worker images", scope: "write" },
      { role: "roles/run.admin", purpose: "Deploy revisions (human operators only)", scope: "admin" },
    ],
    monthlyBudgetAud: 10,
    humanApprovalAboveAud: 1,
    manualConsoleSteps: [
      "APIs & Services → enable Cloud Run Admin, Cloud Build and Artifact Registry APIs.",
      "Artifact Registry → create a Docker repository named 'atlas' in australia-southeast1.",
      "IAM & Admin → Service Accounts → create 'atlas-run-worker'.",
      "When deploying, set --min-instances=0, --max-instances=2, --no-allow-unauthenticated.",
      "Never deploy an always-on service without explicit human approval recorded in Atlas.",
    ],
    notes: "min-instances defaults to 0. Unauthenticated invocation is forbidden.",
  },
  {
    key: "cloud_storage",
    name: "Cloud Storage",
    provider: "google_cloud",
    capability: "object_store",
    description:
      "Object store for raw sources, staged evidence, derived artefacts, exports and approved backups. Private by default; signed URLs only.",
    region: DEFAULT_REGION,
    authMethod: "service_account_key",
    requiredApis: [{ service: "storage.googleapis.com", label: "Cloud Storage API", manual: true }],
    requiredEnvVars: [PROJECT_ENV, AUTH_ENV, "GCS_BUCKET"],
    optionalEnvVars: ["GCS_BACKUP_BUCKET"],
    serviceAccountId: "atlas-storage-object",
    iamRoles: [
      { role: "roles/storage.objectViewer", purpose: "Read Atlas objects", scope: "read" },
      { role: "roles/storage.objectCreator", purpose: "Write new objects (no overwrite, no delete)", scope: "write" },
      { role: "roles/storage.admin", purpose: "Lifecycle and retention changes (human operators only)", scope: "admin" },
    ],
    monthlyBudgetAud: 5,
    humanApprovalAboveAud: 1,
    manualConsoleSteps: [
      "APIs & Services → enable 'Cloud Storage API'.",
      "Cloud Storage → create bucket 'atlas-<project>-primary' in australia-southeast1.",
      "Enable 'Enforce public access prevention' and uniform bucket-level access.",
      "Add lifecycle rules: delete tmp/ after 7 days, transition raw/ to Nearline after 30 days.",
      "Grant objectViewer + objectCreator to 'atlas-storage-object'. Do NOT grant storage.admin to the runtime account.",
    ],
    notes: "No public objects, ever. Deletion is an explicit, audited pathway.",
  },
  {
    key: "secret_manager",
    name: "Secret Manager",
    provider: "google_cloud",
    capability: "secret_store",
    description:
      "Reachability for the Secret Manager API used by the existing Google auth path on Cloud Run. Atlas keeps its own secret registry; nothing is migrated here.",
    region: DEFAULT_REGION,
    authMethod: "service_account_key",
    requiredApis: [
      { service: "secretmanager.googleapis.com", label: "Secret Manager API", manual: true },
    ],
    requiredEnvVars: [PROJECT_ENV, AUTH_ENV],
    optionalEnvVars: [],
    serviceAccountId: "atlas-vertex-invoker",
    iamRoles: [
      { role: "roles/secretmanager.secretAccessor", purpose: "Read runtime credentials on Cloud Run", scope: "read" },
    ],
    monthlyBudgetAud: 1,
    humanApprovalAboveAud: 1,
    manualConsoleSteps: [
      "APIs & Services → enable 'Secret Manager API'.",
      "Grant roles/secretmanager.secretAccessor to the Atlas runtime service account only.",
      "Do not grant secretmanager.admin to any runtime identity.",
    ],
    notes: "Probe lists secret NAMES only. Atlas never reads a payload through this path.",
  },
  {
    key: "google_drive",
    name: "Google Drive (read-only intake)",
    provider: "google_cloud",
    capability: "provenance_source",
    description:
      "Read-only provenance intake: bounded metadata listing of a shared source folder. No write scope, no Drive-wide scan.",
    region: "global",
    authMethod: "service_account_key",
    requiredApis: [{ service: "drive.googleapis.com", label: "Google Drive API", manual: true }],
    requiredEnvVars: ["GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON"],
    gatewayEnvVars: ["LOVABLE_API_KEY", "GOOGLE_DRIVE_API_KEY"],
    optionalEnvVars: ["LOVABLE_API_KEY", "GOOGLE_DRIVE_API_KEY", "GOOGLE_DRIVE_USE_CLOUD_IDENTITY", AUTH_ENV],
    serviceAccountId: "atlas-drive-readonly",
    iamRoles: [],
    monthlyBudgetAud: 1,
    humanApprovalAboveAud: 1,
    manualConsoleSteps: [
      "APIs & Services → enable 'Google Drive API'.",
      "IAM & Admin → Service Accounts → create 'atlas-drive-readonly' with NO project role.",
      "Create a JSON key and store it in Atlas as GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON.",
      "Share only the single raw source folder with that identity as Viewer.",
    ],
    notes: "drive.readonly scope only. The adapter issues GET requests and nothing else.",
  },
  {
    key: "google_maps",
    name: "Google Maps Platform",
    provider: "google_cloud",
    capability: "geospatial",
    description:
      "Street View hero imagery, geocoding and places for the property digital twin. Already connected through the Lovable connector gateway.",
    region: "global",
    authMethod: "connector_gateway",
    requiredApis: [
      { service: "maps-backend.googleapis.com", label: "Maps JavaScript API", manual: true },
      { service: "street-view-image-backend.googleapis.com", label: "Street View Static API", manual: true },
      { service: "geocoding-backend.googleapis.com", label: "Geocoding API", manual: true },
      { service: "places-backend.googleapis.com", label: "Places API (New)", manual: true },
      { service: "routes.googleapis.com", label: "Routes API", manual: false },
    ],
    requiredEnvVars: ["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"],
    optionalEnvVars: ["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID", "GOOGLE_MAPS_API_KEY", "LOVABLE_API_KEY"],
    serviceAccountId: "n/a — API key via connector gateway",
    iamRoles: [],
    monthlyBudgetAud: 5,
    humanApprovalAboveAud: 5,
    manualConsoleSteps: [
      "Keep the browser key restricted by HTTP referrer to the Atlas domains.",
      "If Atlas moves to a custom domain, add both https://domain/* and https://*.domain/* to the referrer list.",
      "Server-side Maps calls stay on the connector gateway — never embed a server key in the app.",
    ],
    notes: "Only integration already live. Costs are tracked but not gated by Vertex ceilings.",
  },
];

export function getCloudIntegration(key: string): CloudIntegrationDefinition | undefined {
  return CLOUD_INTEGRATIONS.find((i) => i.key === key);
}

/** Every distinct Google Cloud API Atlas depends on, deduplicated. */
export function allRequiredApis(): { service: string; label: string; usedBy: string[] }[] {
  const map = new Map<string, { service: string; label: string; usedBy: string[] }>();
  for (const i of CLOUD_INTEGRATIONS) {
    for (const a of i.requiredApis) {
      const found = map.get(a.service);
      if (found) found.usedBy.push(i.name);
      else map.set(a.service, { service: a.service, label: a.label, usedBy: [i.name] });
    }
  }
  return [...map.values()].sort((a, b) => a.service.localeCompare(b.service));
}

/** Setup completion for one integration: env presence + enablement. */
export function setupProgress(
  def: CloudIntegrationDefinition,
  envPresent: Record<string, boolean>,
  tested: boolean,
): number {
  const gateway = def.gatewayEnvVars ?? [];
  const viaGateway = gateway.length > 0 && gateway.every((n) => envPresent[n]);
  const names = viaGateway ? gateway : def.requiredEnvVars;
  const total = names.length + 1;
  const have = names.filter((n) => envPresent[n]).length + (tested ? 1 : 0);
  return total === 0 ? 1 : Math.min(1, have / total);
}
