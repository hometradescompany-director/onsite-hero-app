# Atlas engineering rules

- Create router caches through `createAtlasQueryClient`; never enable hidden-tab interval reads, so forgotten tabs stop contributing polling activity.
- The Steward mini feed uses private per-staff-user data-free doorbells only; retain authenticated query/RLS as the sole data path, and subscribe only while mounted and visible to avoid idle heartbeats.

- Parsed synthetic fixture payloads live in `fixtures/parsed/`, dry-run reports in `fixtures/dry-run/`, produced by `scripts/fixtures/` — kept out of the app bundle and never loaded live without an approved dry-run.
- Fixture dry-runs use a client that can only read and throws on every write verb — the dry-run gate must be enforced by construction, not by convention.
- Atlas-to-Swarm work hand-off uses `src/contracts/atlas-swarm-handoff/v1` over atlas-event/v1, with results returned through the existing Gateway event ingest — no second transport or event store.
- New authority/identity work follows `docs/architecture/authority-capability-inspection-2026-10-05.md`: add alongside the old role model and extend the existing permission catalog; never delete roles or policies to migrate.
- Steward reference tables are admin/owner-only; ordinary users get only narrow server-side projections (active oath, active scoring columns).
- Codex documents live in append-only `codex_documents`, validated by `src/contracts/hub-tech-codex/validate.ts` on server; corrections supersede via new rows — storage never grants authority.
- Provider keys in Google Secret Manager use only fixed names: platform keys via `SECRET_MANAGER_NAMES` (explicit env wins); tenant keys via `secretRefFor` in src/modules/secrets/provider-credentials/catalog.ts, which the `provider_credential_bindings` CHECK mirrors — never a caller-supplied secret name, and never a value outside Secret Manager.

- Steward pilot measurements append to the existing event spine after owner/admin verification; browser counters stay session-local and missing/reset measurements remain gaps to avoid idle polling and false savings claims.

- HomeFlow Heartbeat evidence is projected from existing repository declarations and dated provider observations; publication, editor head, release version and runtime health stay separate so stale health cannot invent missing metadata. A release-specific source witness may reconcile unknown release evidence only, never a degraded health reading; deployment IDs alone are not source witnesses.
- `/more/native-crud` is internal-only incubation over existing companion transport and owner-scoped history, not an execution authority; require authenticated staff on its chat requests, keep unsupported lifecycle/tools disabled, and retain the canonical exact-HEAD publication gate.
- Native CRUD history discovery and resume are read-only owner-filtered projections of `persona_threads`/`persona_messages`; reset transcripts on account changes and fail closed on history/storage errors, so another owner's data or unknown history cannot become a writable local session.
- Document extraction requires staff, active organisation, caller uploader ownership and a caller-prefixed canonical path; download with the caller client, never privileged storage, because inserted row metadata is not authority.
- Device administration accepts only explicit true, error-free admin/owner role checks; database errors and malformed results deny access before privileged clients, so device ownership cannot award approval.
- HALO (formerly CAT/JAZZA) stays a pure simulation module (`src/modules/halo`, alias `src/modules/cat-jazza`) with no I/O, tables or authority; production wiring needs separate approval because the doctrine requires simulation before execution.
- Iris approval queue contract v1 (src/contracts/iris-approval/v1) is pure policy: owner-verified, non-agent, non-self decisions only, and execution is hard-disabled until a separately approved authority gate ships.
- Direct GitHub uses only `atlas-github-api-token` in Secret Manager after explicit, error-free platform-owner/admin and active-organisation stewardship checks; no connector/env fallback, arbitrary repository, provider body or secret-derived receipt. Keep this Atlas-only integration out of the portable barrel.
- GitHub observations are bounded GET-only receipts; credential setup validates a zero-write plan before explicit confirmation, audits saves on the existing spine, and never retries a committed save for missing audit acknowledgement. Repository execution remains hard-disabled.

- GitHub Paths A/B/C remain explicitly selected and independent; Path C uses fixed-name Secret Manager GitHub App config/credentials, owner-bound PKCE state, one-time encrypted callbacks and an atomic renewal lease, never auto-fallback or repository execution. Setup commits require a server-verified preview of the exact owner/configuration; callback cannot bind identity until authenticated completion.

- GitLab smoke stays Atlas-only in Cloud Console: verified owner/admin operators plus active organisation stewardship, code-fixed GitLab.com project/namespace/main ref (no environment target override), signed zero-write preview, service-only atomic event claim, no POST retries or private GitHub clone; keep it outside the portable barrel so target and authority cannot drift in consumers.

- Diamond/HALO regression experiments stay in offline security tests with disposable synthetic storage and virtual time; never import them into runtime or use synthetic duration as live-observation evidence. Receipts redact capabilities, retain explicit evidence gaps, and expire whole runs rather than thinning audit history.
