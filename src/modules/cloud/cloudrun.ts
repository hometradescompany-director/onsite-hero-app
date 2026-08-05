// Atlas Cloud — Cloud Run deployment boundaries (declaration only).
//
// Atlas must never create an always-running expensive service. Every boundary
// below defaults to min-instances 0, authenticated invocation and a hard
// instance ceiling. Deployment is a human act.

export type ServiceBoundaryKey =
  | "gcp_adapter"
  | "vertex_worker"
  | "bigquery_export_worker"
  | "document_processing_worker"
  | "scheduled_research_worker"
  | "integration_health_service";

export interface ServiceBoundary {
  key: ServiceBoundaryKey;
  name: string;
  purpose: string;
  /** Prepared = code boundary exists; deployed = a human ran the deploy. */
  state: "prepared" | "deployed";
  region: string;
  minInstances: 0 | 1;
  maxInstances: number;
  concurrency: number;
  timeoutSeconds: number;
  cpu: string;
  memory: string;
  /** Never true without an explicit, recorded human approval. */
  allowUnauthenticated: false;
  healthEndpoint: string;
  serviceAccountId: string;
  envSchema: { name: string; required: boolean; secret: boolean; description: string }[];
  requiresHumanApproval: boolean;
}

const REGION = "australia-southeast1";

export const SERVICE_BOUNDARIES: ServiceBoundary[] = [
  {
    key: "gcp_adapter",
    name: "Google Cloud adapter",
    purpose: "Single ingress for Atlas → Google Cloud calls. Holds credentials so no other service does.",
    state: "prepared",
    region: REGION,
    minInstances: 0,
    maxInstances: 2,
    concurrency: 40,
    timeoutSeconds: 60,
    cpu: "1",
    memory: "512Mi",
    allowUnauthenticated: false,
    healthEndpoint: "/healthz",
    serviceAccountId: "atlas-run-worker",
    envSchema: [
      { name: "GOOGLE_CLOUD_PROJECT", required: true, secret: false, description: "Target project id" },
      { name: "GOOGLE_CLOUD_REGION", required: true, secret: false, description: "Deployment region" },
      { name: "GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON", required: false, secret: true, description: "Dev only; unset on Cloud Run (workload identity)" },
    ],
    requiresHumanApproval: true,
  },
  {
    key: "vertex_worker",
    name: "Vertex AI worker",
    purpose: "Executes model requests with cost ceilings and structured-output validation.",
    state: "prepared",
    region: REGION,
    minInstances: 0,
    maxInstances: 2,
    concurrency: 8,
    timeoutSeconds: 120,
    cpu: "1",
    memory: "512Mi",
    allowUnauthenticated: false,
    healthEndpoint: "/healthz",
    serviceAccountId: "atlas-vertex-invoker",
    envSchema: [
      { name: "GOOGLE_CLOUD_PROJECT", required: true, secret: false, description: "Target project id" },
      { name: "GOOGLE_CLOUD_REGION", required: true, secret: false, description: "Vertex region" },
      { name: "VERTEX_DEFAULT_MODEL", required: false, secret: false, description: "Allow-listed default model" },
    ],
    requiresHumanApproval: true,
  },
  {
    key: "bigquery_export_worker",
    name: "BigQuery export worker",
    purpose: "Explicit, batched export of approved Atlas data into atlas_* datasets.",
    state: "prepared",
    region: REGION,
    minInstances: 0,
    maxInstances: 1,
    concurrency: 1,
    timeoutSeconds: 300,
    cpu: "1",
    memory: "1Gi",
    allowUnauthenticated: false,
    healthEndpoint: "/healthz",
    serviceAccountId: "atlas-bigquery-worker",
    envSchema: [
      { name: "GOOGLE_CLOUD_PROJECT", required: true, secret: false, description: "Billing/run project" },
      { name: "BIGQUERY_LOCATION", required: false, secret: false, description: "Dataset location" },
    ],
    requiresHumanApproval: true,
  },
  {
    key: "document_processing_worker",
    name: "Document processing worker",
    purpose: "Parses raw sources into staged/processed artefacts with checksums.",
    state: "prepared",
    region: REGION,
    minInstances: 0,
    maxInstances: 2,
    concurrency: 4,
    timeoutSeconds: 300,
    cpu: "1",
    memory: "1Gi",
    allowUnauthenticated: false,
    healthEndpoint: "/healthz",
    serviceAccountId: "atlas-storage-object",
    envSchema: [
      { name: "GOOGLE_CLOUD_PROJECT", required: true, secret: false, description: "Target project id" },
      { name: "GCS_BUCKET", required: true, secret: false, description: "Primary object bucket" },
    ],
    requiresHumanApproval: true,
  },
  {
    key: "scheduled_research_worker",
    name: "Scheduled research worker",
    purpose: "Runs approved Steward Research missions on a schedule.",
    state: "prepared",
    region: REGION,
    minInstances: 0,
    maxInstances: 1,
    concurrency: 1,
    timeoutSeconds: 600,
    cpu: "1",
    memory: "512Mi",
    allowUnauthenticated: false,
    healthEndpoint: "/healthz",
    serviceAccountId: "atlas-run-worker",
    envSchema: [
      { name: "GOOGLE_CLOUD_PROJECT", required: true, secret: false, description: "Target project id" },
    ],
    requiresHumanApproval: true,
  },
  {
    key: "integration_health_service",
    name: "Integration health service",
    purpose: "Cheap periodic probes for every enabled integration.",
    state: "prepared",
    region: REGION,
    minInstances: 0,
    maxInstances: 1,
    concurrency: 10,
    timeoutSeconds: 30,
    cpu: "1",
    memory: "256Mi",
    allowUnauthenticated: false,
    healthEndpoint: "/healthz",
    serviceAccountId: "atlas-run-worker",
    envSchema: [
      { name: "GOOGLE_CLOUD_PROJECT", required: true, secret: false, description: "Target project id" },
    ],
    requiresHumanApproval: true,
  },
];

export function serviceBoundary(key: string): ServiceBoundary | undefined {
  return SERVICE_BOUNDARIES.find((s) => s.key === key);
}

export interface DeploymentGuardResult {
  ok: boolean;
  violations: string[];
}

/** Refuse a deployment plan that breaks Atlas cost or access doctrine. */
export function guardDeployment(
  boundary: ServiceBoundary,
  plan: { minInstances: number; maxInstances: number; allowUnauthenticated: boolean; humanApproved: boolean },
  maxInstancesCeiling: number,
): DeploymentGuardResult {
  const violations: string[] = [];
  if (plan.allowUnauthenticated) violations.push("Unauthenticated invocation is forbidden for Atlas services.");
  if (plan.minInstances > 0 && !plan.humanApproved) {
    violations.push("An always-warm service (min-instances > 0) requires explicit human approval.");
  }
  if (plan.maxInstances > maxInstancesCeiling) {
    violations.push(`max-instances ${plan.maxInstances} exceeds the configured ceiling of ${maxInstancesCeiling}.`);
  }
  if (plan.maxInstances > boundary.maxInstances) {
    violations.push(`max-instances ${plan.maxInstances} exceeds the boundary's declared ceiling of ${boundary.maxInstances}.`);
  }
  if (boundary.requiresHumanApproval && !plan.humanApproved) {
    violations.push(`${boundary.name} requires human approval before deployment.`);
  }
  return { ok: violations.length === 0, violations };
}

/** The gcloud command a human runs. Rendered in the setup console — no secrets. */
export function deployCommand(b: ServiceBoundary, projectId: string, image: string): string {
  return [
    `gcloud run deploy atlas-${b.key.replace(/_/g, "-")}`,
    `--project=${projectId}`,
    `--region=${b.region}`,
    `--image=${image}`,
    `--service-account=${b.serviceAccountId}@${projectId}.iam.gserviceaccount.com`,
    `--min-instances=${b.minInstances}`,
    `--max-instances=${b.maxInstances}`,
    `--concurrency=${b.concurrency}`,
    `--timeout=${b.timeoutSeconds}s`,
    `--cpu=${b.cpu}`,
    `--memory=${b.memory}`,
    "--no-allow-unauthenticated",
  ].join(" \\\n  ");
}
