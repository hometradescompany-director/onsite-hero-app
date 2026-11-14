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
