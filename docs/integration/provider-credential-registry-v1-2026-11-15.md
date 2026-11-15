# Provider credential registry V1 — receipt (2026-11-15)

Extends the OpenAI companion-chat key path; replaces nothing. No real keys were generated, pasted, migrated or assumed. No cloud IAM, billing, deployment, publish or GitHub main change.

## What exists now
- **Catalog** `src/modules/secrets/provider-credentials/catalog.ts` (pure): providers `openai`, `gemini`; type `api_key`; purposes `companion_chat`, `model_inference`; per-provider shape check and allowed roles (`owner`, `admin`); expiry default 90 days, 1–365; `secretRefFor` = `atlas-cred-<provider>-<purpose>-<organisation uuid>`.
- **Table** `public.provider_credential_bindings` (migration `provider_credential_bindings_v1`): organisation, provider, type, purpose, secret_ref, fingerprint (`sha256:` + 16 hex), owner, created/expires, status `active → revoked | superseded` (one-way), no value column. CHECK forces secret_ref to the derived formula and expiry ≤ 366 days. No DELETE. RLS: `can_steward_provider_credentials(org)` = active organisation + global owner/admin + owner/admin membership in that organisation. `register_provider_credential_binding` supersedes and inserts atomically as the caller.
- **Events** (trigger, system_events): `credential.binding.registered | superseded | revoked`, payload binding id, provider, type, purpose, fingerprint, expiry, status — no value, no secret_ref, no organisation id.
- **Save** `service.server.ts`: authorize → provider/purpose/type/shape/expiry → active organisation → cloud identity → Secret Manager write → fingerprint → register. A failed write surfaces the exact non-secret blocker (project id, API or permissions). A failed registration after write is reported; the unregistered value is never used.
- **Resolve** `resolver.server.ts`: returns a value only for a registered, unexpired binding whose derived name matches and whose stored value matches the fingerprint; otherwise a typed state (`no_tenant`, `not_registered`, `expired`, `revoked`, `reference_mismatch`, `cloud_identity_missing`, `secret_missing`, `permission_denied`, `unavailable`, `fingerprint_mismatch`).
- **Server functions** `functions.ts`: list, save, revoke, check (state only). **UI** `ProviderCredentialsCard` under the existing OpenAI card on `/more/cloud`.
- **OpenAI compatibility**: the platform `OPENAI_API_KEY` path (`atlas-openai-api-key`) and chat are unchanged; it now shares the OpenAI shape check and the write-error classifier.

## Validation
- Migration dry-run (rolled back, zero writes): owner tenant saw 3, other-tenant admin 0, stranger 0; mutate/reactivate/400-day expiry/unknown provider/raw value as fingerprint/foreign secret name refused; delete 0 rows; cross-tenant revoke 0 rows; 5 events, 0 containing key-like text. Post-check: table absent, 0 events.
- RED then GREEN: `bunx vitest run src/modules/secrets/provider-credentials` 16/16.
- `NODE_OPTIONS=--max-old-space-size=4096 bunx vitest run src/modules/secrets src/modules/companions/chat src/modules/steward src/modules/cloud` — 81 files, 1,483 tests passed.
- `tsgo -b --noEmit` clean.
- Browser (signed in as owner, fake Gemini-shaped value): card rendered; save refused with "Secret Manager API (secretmanager.googleapis.com) is disabled in Google Cloud project atlas-substrate-contacts"; field cleared; value absent from toast and browser storage; 0 bindings, 0 events written.

## Blocked (owner action in Google Cloud, not taken here)
- `secretmanager.googleapis.com` disabled in `atlas-substrate-contacts` (read-only GET 2026-11-15: 403 SERVICE_DISABLED).
- Connector service account then needs `secretmanager.secrets.create`, `secretmanager.versions.add`, `secretmanager.versions.access` (e.g. Secret Manager Admin, or narrower custom role).
- Not wired: no runtime reads tenant bindings yet (`runtimeConsumers: []`). Revoking ends the binding; the value stays in Secret Manager until overwritten or destroyed by an owner.

## Rollback
Revert the commit; drop `register_provider_credential_binding`, the three trigger functions, `can_steward_provider_credentials` and `provider_credential_bindings` in a new migration. Secrets named `atlas-cred-*` (if any were later created) can be destroyed in Secret Manager by an owner.

## Update 2026-11-15 — Google Cloud blocker cleared
- `GOOGLE_CLOUD_PROJECT` changed from the display name `atlas-substrate-contacts` to the canonical project id `smart-setting-514808-f8` (owner go-ahead). Non-secret config value; other Google Cloud features reading this setting now target the same project.
- Connector identity: `gdrive-link@clear-coyote-505919-h1.iam.gserviceaccount.com` (via "Jarrod's Google Cloud API", WIF), granted Secret Manager Admin on `smart-setting-514808-f8` by the owner.
- Read-only verification: `projects/smart-setting-514808-f8:testIamPermissions` → HTTP 200 with `secretmanager.secrets.create`, `secretmanager.secrets.list`, `secretmanager.versions.add`, `secretmanager.versions.access`. `GET secrets?pageSize=5` → HTTP 200, no secrets yet.
- No test values written. First real save is left to the owner via /more/cloud.
- Rollback: set `GOOGLE_CLOUD_PROJECT` back to its previous value.

## Update 2026-11-15 (09:45 UTC) — first real OpenAI save landed; audit writer fixed

- Secret Manager (project `smart-setting-514808-f8`, read-only list via connector): secret `atlas-openai-api-key` created 2026-11-15T09:28:24Z. Value never read.
- Defect found: `adminEmitEvents` used `upsert(..., { onConflict: "dedup_key" })`, but `system_events` dedups through a **partial** unique index (`WHERE dedup_key IS NOT NULL`), which Postgres cannot match. Every server-side emission failed silently (worker logs 09:28:27, 09:29:41, 09:31:48: "no unique or exclusion constraint matching the ON CONFLICT specification"). Newest stored `system_events` row before the fix: 2026-10-12.
- Impact: the three `secret.provider_key.saved` records for today's saves were not stored, and other server-side emitters (42 modules) were affected the same way. Not backfilled — fingerprints are not recoverable without reading the value, and records are not fabricated.
- Fix (code only, no schema change): unkeyed rows insert as one batch; keyed rows insert one at a time, with 23505 treated as a dedup skip. Test `src/modules/steward/lib/admin-emit.test.ts` (4 cases) failed before, passes after. Dry-run DO block confirmed both row shapes are accepted, then rolled back.
- Next save from the OpenAI card should appear under its recent-saves list with email, time, reference and fingerprint.

## Update 2026-11-15 20:10 Brisbane — Gemini, live chat, Codex refusal, history audit
- Keyless Gemini (Vertex AI via "Jarrod's Google Cloud API"): read-only testIamPermissions on smart-setting-514808-f8 for `aiplatform.endpoints.predict` returned 200 `{}` — permission absent. Blocked on owner: enable Vertex AI API + grant `roles/aiplatform.user` to the connection identity. Nothing built.
- Chat already resolves OPENAI_API_KEY from Secret Manager (`atlas-openai-api-key`) — the owner's saved key. Preview /api/chat streamed a real OpenAI Responses reply. No code change needed.
- Codex refusal: document 850975a8 (unit_id atlas-qa-refusal-2026-11-15, grants_authority:true) stored as refused with reason "grants_authority must be exactly false"; visible on Documents tab.
- History audit: 11 database recorders write system_events (attributes, codex, cost, attachments, notes, invoice payments, invoice reminders, library x13 tables, migration map, relationships, provider credential bindings) plus app writers (steward admin-emit, gateway pipeline/capsule/admin, public proposals, HomeFlow inbound, OpenAI key save). Actor present: codex 100%, organisation.context 100%, customer.created 100%; gateway/relationship/migration/notes/attachments/library rows 0% (older rows, service-side writes). `secret.provider_key.saved`: no entries yet — the first OpenAI save predates the logger fix. Second key save by owner is the first live proof.
- Security scan clean of criticals; 255 test files / 3784 tests pass.
