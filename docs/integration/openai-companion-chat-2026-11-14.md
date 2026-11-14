# OpenAI companion chat via Atlas secret system — receipt 2026-11-14

## What changed
- `OPENAI_API_KEY` registered as `provider_external` (never derived) in `src/modules/secrets/registry.ts`.
- `resolveSecret` gains an explicit allowlist `SECRET_MANAGER_NAMES = { OPENAI_API_KEY: "atlas-openai-api-key" }`. Order: explicit env -> Secret Manager (allowlisted name only) -> typed state. New typed states: `cloud_identity_missing`, `unavailable`; 403 -> `permission_denied`; missing -> `external_required`. Other descriptors unchanged.
- Owner/admin write-only form: Cloud Console (`/more/cloud`), card "OpenAI key for companion chat". Server functions `getOpenAiCredentialStatus` / `setOpenAiCredential` (bearer auth + existing `requireCloudAdmin`), writing only `atlas-openai-api-key` via existing `createSecretManagerSecret`. No readback, no browser storage, input cleared after submit, sanitised errors, value-free result (fingerprint only). Not recorded in the event spine (nothing value-bearing to record beyond the save; follow-up if wanted).
- `/api/chat`: `selectChatProvider` picks OpenAI Responses (`OPENAI_CHAT_MODEL`, default `gpt-6.1-sol`, `store: false`, 4000 output tokens, request abort propagated) when the key resolves; otherwise the existing Gemini gateway path. A denied/unreachable key lookup returns 503, never a silent fallback. Provider errors sanitised. Memory extraction stays on `LOVABLE_API_KEY` and is skipped if absent; messages still save.
- Package: `@ai-sdk/openai@4.0.27` (exact pin matching installed `ai@7.0.48`).

## Validation
- RED: new tests failed (modules missing) before implementation.
- `bunx vitest run src/modules/secrets src/modules/companions/chat`: 41 passed.
- Full suite (4 GB): 252 files passed / 1 skipped; 3720 tests passed / 40 skipped.
- `tsgo -b --noEmit`: no errors. Preview build OK.
- Browser (signed in as owner): form saved nothing, field cleared, showed the cloud-identity blocker.

## Blocker
Cloud identity absent (names only): no `GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON`, no `K_SERVICE`; `GOOGLE_CLOUD_PROJECT` present. The service account needs Secret Manager secret create, version add and access on `atlas-openai-api-key`. Then enter the key at `/more/cloud`.

## Rollback
Revert this commit. Optional: delete secret `atlas-openai-api-key` in Google Secret Manager. Chat returns to the Gemini gateway path automatically whenever the key is absent.

## Three different "roots" — do not confuse
- **Swarm Hub Control `founder_root`** (owner-reported, from its `src/modules/credential-authority`): control-plane authority over Swarm. It stores credential HMAC hashes only and has no provider-secret vault and no way to retrieve keys. It is **not integrated** with this credential setup. Atlas does not accept founder tokens as OpenAI keys, and does not mint, rotate or copy them.
- **Atlas `ATLAS_ROOT_SECRET`**: the cryptographic root used only to derive `derived_internal` secrets. It is never used for `OPENAI_API_KEY`, which is `provider_external` and never derived.
- **Google Cloud identity** (`GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON` / `K_SERVICE`): the storage identity for Secret Manager. It is the current blocker.

Authorisation for saving the key reuses Atlas's existing owner/admin check (`requireCloudAdmin`). No new authority or federation protocol was added. The Atlas→Swarm hand-off and the Swarm→Atlas result paths are unchanged; this commit touches none of their files.

## Update 2026-11-14 — Google Cloud connector identity + save audit
- Linked the Google Cloud API connector (workload identity federation through the Lovable gateway). `secretManagerTransport()` in `root.server.ts` prefers a direct Google identity, else the connector. Only fixed-path Secret Manager read/create/addVersion use it; root minting is unchanged.
- Each successful save emits `secret.provider_key.saved` (pillar steward) into `system_events` with `actor_user_id`, actor email, descriptor, secret name, fingerprint, time and transport. Never the value. Audit failure does not fail a stored save.
- Verified by names only: the connector reaches project `atlas-substrate-contacts`, but Google answered SERVICE_DISABLED — the Secret Manager API is off in that project. Blocker: enable it (owner approval), then save the real key at /more/cloud.
- Rollback: revert this commit; unlink the connector if wanted.

## Connector-path inspection (2026-11-15)
- Connection: "Jarrod's Google Cloud API" (WIF, gateway), project atlas-substrate-contacts. GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON not required on this path; messages updated.
- Secret Manager list call: 403 SERVICE_DISABLED ("Secret Manager API has not been used ... or it is disabled").
- serviceusage.services.get: 403 AUTH_PERMISSION_DENIED — the impersonated account cannot enable the API.
- testIamPermissions on the project for secretmanager.secrets.create / versions.add / versions.access / serviceusage.services.enable / resourcemanager.projects.setIamPolicy: none held (empty response). The account cannot grant itself roles; a project owner must.
- Acting service-account email: not exposed by the connection configuration (unknown).
- Saves now log secret_ref, fingerprint, saved_at, actor email/user id only; Cloud page lists the last 10.
