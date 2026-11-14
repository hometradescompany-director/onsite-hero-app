# Atlas engineering rules

- Parsed synthetic fixture payloads live in `fixtures/parsed/`, dry-run reports in `fixtures/dry-run/`, produced by `scripts/fixtures/` — kept out of the app bundle and never loaded live without an approved dry-run.
- Fixture dry-runs use a client that can only read and throws on every write verb — the dry-run gate must be enforced by construction, not by convention.
- Atlas-to-Swarm work hand-off uses `src/contracts/atlas-swarm-handoff/v1` over atlas-event/v1, with results returned through the existing Gateway event ingest — no second transport or event store.
- New authority/identity work follows `docs/architecture/authority-capability-inspection-2026-10-05.md`: add alongside the old role model and extend the existing permission catalog; never delete roles or policies to migrate.
- Steward reference tables are admin/owner-only; ordinary users get only narrow server-side projections (active oath, active scoring columns).
- Codex documents live in append-only `codex_documents`, validated by `src/contracts/hub-tech-codex/validate.ts` on server; corrections supersede via new rows — storage never grants authority.
- Provider keys stored in Google Secret Manager must be listed in `SECRET_MANAGER_NAMES` (src/modules/secrets/resolver.server.ts) with a fixed name — explicit env wins; no arbitrary secret lookup by caller-supplied name.
