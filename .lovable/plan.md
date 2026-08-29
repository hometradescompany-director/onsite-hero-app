# Atlas → ChatGPT/Codex plugin: repo-grounded readiness map

Inspection only. No files other than this plan were touched.

## 1. Existing boundary seams (implemented today)

| Seam | Files | Status |
| --- | --- | --- |
| MCP server (already live) | `src/lib/mcp/index.ts`, 29 tools in `src/lib/mcp/tools/`, `src/lib/mcp/supabase.ts`, routes `src/routes/mcp.ts`, `src/routes/[.mcp]/list-tools.ts`, `src/routes/[.mcp]/invoke-tool/$tool.ts`, `src/routes/[.well-known]/oauth-protected-resource.ts`, manifest `.lovable/mcp/manifest.json` | Implemented. OAuth issuer = Supabase auth, audience `authenticated`; every tool acts as the signed-in user, so RLS is the authority. |
| Atlas Gateway (external, non-user callers) | `src/modules/gateway/{DOCTRINE.md,types.ts,registry.ts,index.ts}`, `lib/{pipeline.server.ts,capability.ts,capsule.server.ts,event-ingest.ts,admin.functions.ts}`, routes `src/routes/api/public/v1/*` | Implemented. Bearer `atlas_gw_` tokens (SHA-256 hashes stored), deny-by-default capability match, sealed-subject refusal, `gateway_requests` audit + `gateway.*` spine events, redacted bounded capsules (`MAX_CAPSULE_FACTS = 40`). |
| Guest capability boundary | `src/contracts/atlas-host-contract.v1.ts` | Implemented as a contract (identity/storage/provenance capability objects, pseudonymous `principalRef`, no PII). |
| Federation declaration | `src/contracts/product-federation/v0/index.ts`, tests in `src/contracts/product-federation/__tests__/`, UI `/more/software/federation` | Implemented; declarative only — it declares seams, it does not create authority. |
| Read-only snapshot adapter | `src/contracts/atlas-snapshot-adapter/v1/`, `__tests__/conformance.test.ts` | Implemented host-side; no external consumer/transport. |
| HomeFlow boundary + integration bridge | `src/contracts/homeflow-boundary/v1/`, `src/modules/homeflow-sync/`, `src/modules/integration/`, `src/routes/api/public/v1/integrations/homeflow` | Implemented; the reference example of a real federated edge. |

## 2. Mechanisms a plugin must reuse, not duplicate

- Identity/auth: Supabase session (`src/integrations/supabase/client.ts`, `src/lib/supabase-auth.server.ts`), MCP OAuth issuer in `src/lib/mcp/index.ts`; gateway tokens in `pipeline.server.ts`.
- Authorization: `src/modules/permissions/` (`lib/permissions.functions.ts` — `can`, `requirePermission`, approvals, `permission_checks` audit) plus RLS. Gateway capabilities (`verb:subject_kind`) in `src/modules/gateway/lib/capability.ts`.
- Event spine: `src/modules/steward/` (`emitSystemEvent`, `system_events`); never write a parallel log.
- Provenance/evidence/absence: `src/modules/software/types.ts` typed absence (`k`/`u`), `src/modules/provenance-docs/`, `src/modules/eyes/` observation-first contracts.
- Auditability + heartbeat: `src/modules/auditability/` (`contract.ts`, `lib/heartbeat.ts`) — the existing standing/observability ladder.
- Nearest analogue to Purpose-Permission-Time: no module uses that name. The equivalent primitives are gateway capability `verb + subject_kind + scope + expires_at` plus `intent` on capsules. A plugin should compose those, not invent a new construct.

## 3. Source-of-truth boundaries

Atlas owns: identity, roles/permissions, `system_events`, gateway clients/capabilities/tokens/requests/capsules/proposals, registries, custody/provenance records.
Projections (never authoritative): capsules, federation registry rows, snapshot adapter output, Software Hub views, HomeFlow registry projection, mirror/redundancy status.
A plugin therefore stores nothing durable of its own: no cached entity store, no shadow permission table, no second event log. Every plugin response must be a capsule/read-model produced by existing server code.

## 4. Read-safe V0 candidates

Implemented and testable today (already `readOnlyHint`): `list_customers`, `list_properties`, `get_property_timeline`, `list_jobs`, `list_quotes`, `list_invoices`, `get_invoice`, `list_documents`, `list_job_documents`, `list_job_photos`, `list_system_events`, `list_registries`, `get_registry_health`, `get_cosmos_telemetry`, `get_event_stream_summary`, `get_sync_status`. Gateway side: `GET /api/public/v1/capabilities`, `POST /api/public/v1/context`, `GET /api/public/v1/events`, plus `knowledge`/`epistemic-*` read routes.

Declared/planned only: Founder's Compass snapshot consumer/transport, operational GitHub mirroring, Threshold Guardian / Ethical Review governance, Traffic Hub live control, Diamond Academia.

## 5. Write capabilities too consequential for V0

`create_lead`, `update_job_status`, `generate_invoice`, `generate_invoice_pdf`, `generate_quote_pdf`, `record_invoice_deposit`, `record_invoice_payment`, `configure_invoice_reminders`, `generate_invoice_reminders`, `send_invoice_reminder`, `export_invoices`, `upload_job_photo`; gateway `observe:*` and `propose:*` (`observations.ts`, `events.ts` POST, `entities.ts`, `proposals.ts`); HomeFlow outbound delivery/replay. Any of these in a plugin needs explicit per-call confirmation, `requirePermission`, narrow scope, reversibility, and a spine event.

## 6. Test infrastructure available

`vitest.config.ts` (+ cloud/normalization configs), scripts `test:federation`, `test:homeflow-boundary`, `test:security`, `test:holons`, `test:cohesion`, `test:e2e` (Playwright, `e2e/`), CI gates in `.github/workflows/` (holons, homeflow-boundary, normalization, protected-migrations, security-regression). Gateway has only `src/modules/gateway/__tests__/event-ingest.test.ts`; there are **no tests over `src/lib/mcp/`**. That is the main gap a plugin pass must close, plus `app_mcp_server--extract_mcp_manifest` for manifest validity.

## 7. Blockers and risks

1. No MCP tool tests and no MCP-surface contract test — tool drift is currently invisible.
2. Read and write MCP tools sit in one undifferentiated `tools:` array in `src/lib/mcp/index.ts`; nothing structurally prevents a write tool entering a "read-only" plugin surface.
3. MCP tools bypass `src/modules/permissions/` and rely on RLS alone; gateway capability semantics and MCP semantics are two different authority vocabularies.
4. No production gateway token/client exists for an external plugin caller; capability grants are unissued.
5. Gateway capsules exist for a fixed subject-kind set only; ChatGPT-style broad questions will hit typed refusals — that is correct behaviour but must be surfaced as typed absence, not an error.
6. Stale-doc risk: several `docs/integration/*` notes describe pre-federation state; the plugin prompt should treat `src/contracts/**` and `src/modules/gateway/**` as truth over prose.

## 8. Smallest viable V0 shape

A **read-only MCP profile over the existing surfaces** — no new subsystem:

- Declare an explicit read-only tool allowlist derived from the existing tools (a manifest/profile constant), asserted by a test that fails if any tool without `readOnlyHint: true` enters it.
- Register the plugin as a **gateway client** with `read:*` capabilities only, so authority is expressed in the vocabulary Atlas already audits, and refusals are structured.
- Answer through `buildCapsule` / existing read tools; return typed absence for anything outside granted subject kinds.
- Emit `gateway.*` events for every call; store nothing new.
- Declare the plugin in `ProductFederationContract/v0` with edge state `declared` until a conformance test moves it to `tested`.

Rule preserved: standalone depth (plugin ships separately), nested presence (declared in the federation registry), shared contracts (host contract + gateway capabilities), one truth (Atlas).

## Files the future implementation prompt must tell the agent to inspect first

`.agents/skills/system-architect/SKILL.md`; `src/lib/mcp/index.ts`; `src/lib/mcp/supabase.ts`; `src/lib/mcp/tools/list-jobs.ts` (canonical tool shape); `src/routes/mcp.ts`; `.lovable/mcp/manifest.json`; `src/modules/gateway/DOCTRINE.md`, `types.ts`, `lib/pipeline.server.ts`, `lib/capability.ts`, `lib/capsule.server.ts`; `src/routes/api/public/v1/capabilities.ts` and `context.ts`; `src/contracts/atlas-host-contract.v1.ts`; `src/contracts/product-federation/v0/index.ts`; `src/modules/permissions/DOCTRINE.md` and `lib/permissions.functions.ts`; `src/modules/steward/index.ts`; `src/modules/auditability/contract.ts`; `src/modules/software/types.ts`; `package.json` test scripts.
