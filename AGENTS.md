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
- GitHub observations are bounded GET-only receipts; credential setup validates a zero-write plan before explicit confirmation, audits saves on the existing spine, and never retries a committed save for missing audit acknowledgement. The only GitHub write is v1 `github-pr-write`: one new `atlas/*` branch adding new files, then a draft PR to main, executed only with an approved, unexpired, non-self Iris record whose evidenceRef binds the exact plan digest (rebuilt from current main); no main push, merge, overwrite, .github edit or retry. Approvals persist in the existing `approval_requests` (key `github.pull_request.open`); database triggers make the digest/requester/expiry immutable, allow one owner/admin non-self non-agent decision with a reason before expiry, and `consume_github_pr_approval` atomically marks it used once before the first write — never restored on failure. Not yet wired to a server function or UI — wiring is a separate approval.

- GitHub Paths A/B/C remain explicitly selected and independent; Path C uses fixed-name Secret Manager GitHub App config/credentials, owner-bound PKCE state, one-time encrypted callbacks and an atomic renewal lease, never auto-fallback or repository execution. Setup commits require a server-verified preview of the exact owner/configuration; callback cannot bind identity until authenticated completion.

- GitLab smoke stays Atlas-only in Cloud Console: verified owner/admin operators plus active organisation stewardship, code-fixed GitLab.com project/namespace/main ref (no environment target override), signed zero-write preview, service-only atomic event claim, no POST retries or private GitHub clone; keep it outside the portable barrel so target and authority cannot drift in consumers.

- Diamond/HALO regression experiments stay in offline security tests with disposable synthetic storage and virtual time; never import them into runtime or use synthetic duration as live-observation evidence. Receipts redact capabilities, retain explicit evidence gaps, and expire whole runs rather than thinning audit history.

- Invoice payment state (paid/deposit-paid status, paid dates, balance reductions) and the owner role are guarded by database triggers (`guard_invoice_payment_authority`, `guard_owner_role_assignment`); server code adds an early refusal only, because RLS admits all staff and admins and cannot express these rules.

- Customer portal photos are served only by `/api/public/portal-photo/$token/$photoId`, which re-checks the portal credential on every request; never issue signed storage links for them, because a link outlives a revoked credential.
- Diamond server functions that contact an address parse it with `parseAtlasOwnOrigin` (src/modules/diamond/lib/atlas-hosts.ts); the linked account on a customer is guarded by the `guard_customer_account_link` trigger (admin/owner only, never the caller's own account) because RLS admits all staff.
- Untrusted text (document extraction, reviewer overrides) is never spliced into a PostgREST `.or()` string; use one bound-value filter per term and treat a failed lookup as a refusal, so dedup cannot be skipped silently.
- Atlas public access requests use `atlas_access_requests`, not HTC leads or authority approvals; validate before insert, emit only an opaque ID on the existing event spine, suppress honeypot emails, and read through operator-checked caller RLS so interest never grants access.

- Customer quote decisions (accept and decline) both require the verified code; `portal_issue_otp` issues only to the customer email on file and returns the existing code while it is usable, because the link alone is not proof of the customer and a re-issue must not cancel a pending approval.
- Staff-only stored files open through a session download (`storage.download`), not a signed link, and caller-supplied keys never become column names or prompt text without an allowlist/pattern check, so access ends with the role and requests cannot widen writes.

- Steward Research retrieval contacts only hosts in the code-fixed list in `src/modules/steward-research/lib/source-host-allowlist.ts`, checked for the origin and every redirect hop before any lookup; no request, role or setting widens it, so the server never fetches a caller-chosen site.
- Job photo MCP tools return image bytes read with the caller's own access and never a signed link, because a link keeps working after access to the job is removed.

- The Aether Genesis phone app lives in `expo/` (Jarrod's incubation override, 2026-12-18) and shares Atlas contracts only through explicit versioned adapters; it never imports `src/` runtime internals, so Atlas main stays unchanged by the phone app.
- Aether sensor code never labels invented data as hardware: a build without the native reader shows an unavailable state, and synthetic fixtures carry their own provenance, because real observations and simulated ones must stay distinguishable.
- Private Aether test APKs come only from `.github/workflows/aether-android-apk.yml` (release variant, generated debug key, no secrets, receipt with SHA-256); never add store credentials or a real keystore there, so a test build cannot become a store release by accident.
- The Aether text game kernel (`expo/lib/yang/game.ts`) imports nothing and is replayed from seed plus command log; screens own storage and seed choice, so no sensor reading can alter or reward the game.

- Work handed to Swarm passes `parseSwarmHandoffInput` (src/modules/gateway/lib/swarm-handoff-bounds.ts): code-fixed work kinds and flat primitive parameters only, so a request never chooses what leaves Atlas. Paid lookups reachable by a portal link (Street View) go through a stored copy keyed by record id (`street-view-cache.ts`), so a link cannot repeat the charge. Diamond runs pass `refreshTarget` so permission is re-read before every probe; unknown permission halts the run.
- Invoice price reductions and every payment-ledger write are enforced by database triggers (`guard_invoice_payment_authority`, `guard_invoice_payment_ledger`); tools add an early refusal only.


- Messaging uses only the canonical `src/contracts/message-envelope` (promoted from Atlas unchanged) through `src/modules/gateway/lib/message-ledger.ts`; replay protection and receipts live on the event spine's unique dedup key, each receipt state is attested and stored on its own, and recipients are the code-fixed list in `message-authority.ts`, so no second protocol, inferred receipt or caller-chosen address can appear.

- Check history, permission history and connection test results are written only by server code after it verifies the caller; "added on" dates and attribute windows are pinned by database triggers for signed-in writers, because RLS admits the role but cannot vouch for the values.

- Atlas Home declarations and its builder remain server-only, read after explicit, error-free caller-scoped checks that the caller is staff or a verified researcher (either check erroring denies); browser projection helpers accept an authorized model only, so client role state cannot expose the overview.

- Email enquiries reach the pipeline only through `src/modules/communications/email-intake`: read-only Gmail via the connector gateway, mailbox identity proven against the code-fixed address before any message read, operator-selected ids re-read on the server, and leads written with the caller's access carrying an opaque `source_receipt` (unique per organisation in the database) — so no request picks the mailbox, no email content is stored, and a re-import or race cannot duplicate a lead. Mail from code-fixed engineering senders is never a lead: ticked reports append structured facts only to the event spine, marked unverified, once per message.

- Authorship, upload dates, cost history and message-link targets are pinned by database triggers, and steward evidence about oneself is refused, because RLS admits the role but cannot vouch for the values. The paid Street View request is claimed once per stored path.
