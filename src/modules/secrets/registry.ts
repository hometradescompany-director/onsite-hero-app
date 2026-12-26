// Atlas secret bootstrap — descriptor registry.
//
// Derived from a names-only census of environment references in this repo
// (scripts/secret-census.mjs). Only variables the code actually reads appear
// here: a green dashboard full of invented secrets would be a lie.

import type { SecretClass, SecretDescriptor } from "./types";

const D = (d: SecretDescriptor): SecretDescriptor => d;

export const SECRET_DESCRIPTORS: readonly SecretDescriptor[] = [
  // ── public configuration ────────────────────────────────────────────────
  D({
    id: "VITE_SUPABASE_URL",
    class: "public_config",
    purpose: "Browser backend endpoint. Publishable identifier, not a credential.",
    consumers: ["src/integrations/supabase/client.ts"],
    required: true,
    configOnly: true,
    rotatable: false,
  }),
  D({
    id: "VITE_SUPABASE_PUBLISHABLE_KEY",
    class: "public_config",
    purpose: "Browser publishable key. Safe in client bundles by design.",
    consumers: ["src/integrations/supabase/client.ts"],
    required: true,
    configOnly: true,
    rotatable: false,
  }),
  D({
    id: "VITE_SUPABASE_PROJECT_ID",
    class: "public_config",
    purpose: "Backend project identifier used by generated client tooling.",
    consumers: ["src/integrations/supabase"],
    required: false,
    configOnly: true,
    rotatable: false,
  }),
  D({
    id: "SUPABASE_URL",
    class: "public_config",
    purpose: "Server-side backend endpoint.",
    consumers: ["auth-middleware", "client.server", "server functions"],
    required: true,
    configOnly: true,
    rotatable: false,
  }),
  D({
    id: "SUPABASE_PUBLISHABLE_KEY",
    class: "public_config",
    purpose: "Server-side publishable key used for RLS-scoped clients.",
    consumers: ["auth-middleware", "public read server functions"],
    required: true,
    configOnly: true,
    rotatable: false,
  }),

  // ── root / provider authority ───────────────────────────────────────────
  D({
    id: "SUPABASE_SERVICE_ROLE_KEY",
    class: "root_external",
    purpose: "Privileged backend key. Issued by the backend platform; cannot be derived.",
    consumers: ["src/integrations/supabase/client.server.ts"],
    required: false,
    rotatable: false,
  }),
  D({
    id: "GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON",
    class: "root_external",
    purpose: "Root Google Cloud identity for Vertex, BigQuery, Storage and Secret Manager.",
    consumers: ["src/modules/cloud/providers/google/auth.server.ts"],
    required: false,
    rotatable: false,
  }),
  D({
    id: "ATLAS_ROOT_SECRET",
    class: "root_external",
    purpose: "Root of trust for HKDF derivation of internal Atlas secrets.",
    consumers: ["src/modules/secrets/root.server.ts"],
    required: false,
    rotatable: false,
  }),

  // ── cloud-mintable / cloud configuration ────────────────────────────────
  D({
    id: "GOOGLE_CLOUD_PROJECT",
    class: "cloud_mintable",
    purpose: "Cloud project identifier. Config, discoverable from the root credential.",
    consumers: ["cloud auth", "storage", "vertex", "bigquery"],
    required: false,
    configOnly: true,
    mintPlan: "Read project_id from the root cloud credential; never invent one.",
    rotatable: false,
  }),
  D({
    id: "GOOGLE_CLOUD_REGION",
    class: "public_config",
    purpose: "Cloud region. Defaults to australia-southeast1.",
    consumers: ["cloud auth", "storage", "vertex"],
    required: false,
    configOnly: true,
    rotatable: false,
  }),
  D({
    id: "GCS_BUCKET",
    class: "cloud_mintable",
    purpose: "Private custody bucket holding unchanged raw provenance bytes.",
    consumers: ["src/modules/cloud/providers/google/storage.server.ts", "provenance-intake custody"],
    required: false,
    configOnly: true,
    mintPlan:
      "Create a private regional bucket with uniform bucket-level access and public access prevention enforced.",
    rotatable: false,
  }),
  D({
    id: "GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON",
    class: "cloud_mintable",
    purpose: "Narrowly scoped drive.readonly identity for provenance intake. Read-only, no project role.",
    consumers: ["src/modules/provenance-intake/drive-readonly.server.ts"],
    required: false,
    mintPlan:
      "Create a service account with NO project IAM role, mint a key, store it in the secret manager, share only the raw source folder as reader.",
    rotatable: false,
  }),

  // ── derived internal ────────────────────────────────────────────────────
  D({
    id: "CRON_SECRET",
    class: "derived_internal",
    purpose: "Bearer token authenticating Atlas-internal scheduled invocations.",
    consumers: ["scheduler routes", "github mirror verification"],
    derivationVersion: 1,
    derivedLengthBytes: 32,
    encoding: "base64url",
    required: true,
    rotatable: true,
  }),
  D({
    id: "ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET",
    class: "derived_internal",
    purpose: "Atlas-issued HMAC key signing outbound HomeFlow deliveries. Atlas is the issuing authority.",
    consumers: ["src/modules/homeflow-integration"],
    derivationVersion: 1,
    derivedLengthBytes: 32,
    encoding: "hex",
    required: false,
    rotatable: true,
  }),
  D({
    id: "HOMEFLOW_TO_ATLAS_WEBHOOK_SECRET",
    class: "provider_external",
    purpose: "Shared key verifying inbound HomeFlow deliveries. HomeFlow is the issuing authority.",
    consumers: ["src/modules/homeflow-integration"],
    required: false,
    rotatable: false,
  }),

  // ── provider external ───────────────────────────────────────────────────
  D({
    id: "RESEND_API_KEY",
    class: "provider_external",
    purpose: "Transactional email provider key.",
    consumers: ["alert delivery"],
    required: false,
    rotatable: false,
  }),
  D({
    id: "GITHUB_MIRROR_TOKEN",
    class: "provider_external",
    purpose: "GitHub token used by the verification-only mirror workflow.",
    consumers: ["scripts/github-mirror-push.mjs"],
    required: false,
    rotatable: false,
  }),
  D({
    id: "GITHUB_ATLAS_TOKEN",
    class: "provider_external",
    purpose: "Atlas owner-only direct GitHub observations; read exclusively from fixed-name Google Secret Manager, never from environment or connector fallback.",
    consumers: ["src/modules/software/github-direct.server.ts"],
    required: false,
    rotatable: false,
  }),
  D({
    id: "ATLAS_GITLAB_PIPELINE_TRIGGER_TOKEN",
    class: "provider_external",
    purpose: "Fixed private GitLab.com project smoke trigger; server-only project secret or fixed-name Secret Manager, never a GitHub credential.",
    consumers: ["src/modules/software/gitlab-smoke-store.server.ts"],
    required: false,
    rotatable: false,
  }),
  D({
    id: "GITHUB_ATLAS_APP_CONFIG",
    class: "provider_external",
    purpose: "Fixed-name Secret Manager GitHub App registration and authorization encryption key; never browser-readable.",
    consumers: ["src/modules/software/github-delegated.server.ts"],
    required: false,
    rotatable: false,
  }),
  D({
    id: "GITHUB_ATLAS_APP_CREDENTIAL",
    class: "provider_external",
    purpose: "Owner-bound delegated GitHub App access and refresh credentials in fixed-name Secret Manager; rotates only on authenticated demand.",
    consumers: ["src/modules/software/github-delegated.server.ts"],
    required: false,
    rotatable: false,
  }),
  D({
    id: "OPENAI_API_KEY",
    class: "provider_external",
    purpose: "Owner's OpenAI account key for companion chat. OpenAI is the issuing authority; Atlas never derives it.",
    consumers: ["src/routes/api/chat.ts", "src/modules/companions/chat/provider-select.server.ts"],
    required: false,
    rotatable: false,
  }),
  D({
    id: "LOVABLE_API_KEY",
    class: "provider_external",
    purpose: "Platform AI gateway key. Platform-managed; rotated only by the platform.",
    consumers: ["src/lib/ai-gateway.server.ts"],
    required: false,
    rotatable: false,
  }),
  D({
    id: "HOMEFLOW_ALERT_WEBHOOK_URL",
    class: "provider_external",
    purpose: "HTTPS destination for sync alerts. Endpoint configuration, externally owned.",
    consumers: ["src/modules/homeflow-sync"],
    required: false,
    configOnly: true,
    rotatable: false,
  }),
];

export const SECRET_DESCRIPTORS_BY_ID: ReadonlyMap<string, SecretDescriptor> = new Map(
  SECRET_DESCRIPTORS.map((d) => [d.id, d]),
);

export function descriptor(id: string): SecretDescriptor | undefined {
  return SECRET_DESCRIPTORS_BY_ID.get(id);
}

export function descriptorsByClass(cls: SecretClass): SecretDescriptor[] {
  return SECRET_DESCRIPTORS.filter((d) => d.class === cls);
}

/** Only derived_internal descriptors may ever pass through HKDF. */
export function isDerivable(d: SecretDescriptor): boolean {
  return d.class === "derived_internal";
}
