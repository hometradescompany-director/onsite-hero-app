# Zero-write reconciliation matrix: canonical atlas@3bc0a384 vs editor onsite-hero-app@dd168ec9

- **Date:** 2026-12-07
- **Canonical baseline:** `hometradescompany-director/atlas@main` (`3bc0a384a32175b2bdb0a8584b58ca8c8655ef43`)
- **Editor baseline:** `onsite-hero-app@main` (`dd168ec9509f98c043528777603e2d190cfbe896`)
- **Purpose:** Single decision record for every security-sensitive difference before any sync, import, migration or deployment.
- **Status:** Every row is `UNDECIDED` until Jarrod signs it off. No source code, database, GitHub, or publish changes were made in producing this document.

## Verification-level labels

- **source-level:** Observed by reading files or diffs only; does not prove runtime behavior or applied database state.
- **tested:** Verified by automated tests against a test harness or fixture.
- **runtime-verified:** Observed directly against the live runtime or live database.

Nothing in this matrix is promoted from one level to a higher one without new evidence. The editor's clean deep scan (`dd168ec9`, `source-level` / static code review) does not certify canonical Atlas or a combined tree; any combined tree requires a fresh deep scan.

## Security-sensitive reconciliation matrix

| # | Status | Difference | Current evidence level | Human decision required | Evidence needed before choosing | Safe rollback |
|---|---|---|---|---|---|---|
| 1 | `UNDECIDED` | **Migration streams:** canonical has 85 historical SQL files; editor has 81 SQL files plus 8 Drizzle migrations. Both streams replace property-transfer and device functions, so final behavior depends on application order. | `source-level` | Which environment is the target, which stream is authoritative, and the single forward order. | Read-only dump of the applied migration history from the live database, plus a per-function definition diff (property transfer, device guard). | Rewrite no history. Any new forward migration ships with a paired down-migration that restores the prior function bodies, taken from `pg_get_functiondef` snapshots. |
| 2 | `UNDECIDED` | **Device trust guard:** editor migration 0006 (UPDATE only, trusts a null user, guards enumerated fields, skips when `public.devices` is absent) vs canonical (INSERT/UPDATE, explicit trusted roles, covers future fields, aborts when the table is absent). | `source-level` (historical `devices` absence checked earlier, not rechecked here) | The trust model, and what happens when `public.devices` is absent. | Fresh read-only check that `public.devices` is still absent; explicit decision on whether service/null callers are trusted. | Keep the guard conditional. Rollback is `DROP TRIGGER`; it creates or removes no table. |
| 3 | `UNDECIDED` | **Property link and transfer permissions:** canonical uses named staff roles and a caller-scoped org RPC; editor uses `is_staff` and a privileged resolver. Both share the atomic actor-checked transfer helper. | `source-level` / `tested` (editor permission regressions) | The role matrix for linking and transferring properties. | Live `pg_policies` plus role grants; real permission tests for staff in the same org, staff in another org, a non-staff user, and a portal user. | Keep the atomic actor-checked transfer function. Revert by restoring the prior function definition snapshot. Read policies stay untouched. |
| 4 | `UNDECIDED` | **GitHub Watch / Council:** canonical requires admin/owner for privileged Watch operations and staff for Council status; editor allows creator-run paths, lacks schedule scoping on some acknowledgements, and exposes Council seat status without auth. | `source-level` | Who may run, acknowledge, and view Watch and Council operations. | List of the actual callers of each server function; an acknowledgement-scoping test. | Code-only: revert the commit. Schedule-scoped acknowledgement stays. |
| 5 | `UNDECIDED` | **Scheduler authentication:** editor uses a managed Bearer token (`LOVABLE_CRON_SECRET`, schedule ID 2); canonical uses the `x-github-watch-secret` header (`ATLAS_GITHUB_WATCH_SCHEDULER_SECRET`). | `source-level` (schedule ID 2 HTTP 200 observed earlier) | Which contract to keep. | Latest HTTP responses for schedule ID 2; confirmation that no other caller exists. | Keep legacy job 1 unscheduled but recorded. Roll back by rescheduling the prior contract. Never restore authentication with the publishable key. |
| 6 | `UNDECIDED` | **Quote OTP (editor 0007):** the failure counter rolls back when the function raises an uncaught exception; direct anonymous/authenticated RPC access is reopened after historical service-only restrictions. | `source-level` | Failure semantics; server-mediated versus direct calls; tenant authority for relaying a pending code. | A persistence test that proves the lockout survives; a concurrency test; a grant audit. | Forward fix only (commit the counter before refusing; revoke direct grants). The previous definition is kept for restore. |
| 7 | `UNDECIDED` | **Document intake:** editor adds staff, active-org, and uploader/path checks plus an immutable-provenance trigger. | `source-level` / `tested` (editor regression tests) | Compatibility for legacy filenames; how orgs are assigned. | Read-only count of existing rows whose paths are non-canonical; a regression test for privileged callers. | Rollback is `DROP TRIGGER` and restoring the prior handler. No row edits. |
| 8 | `UNDECIDED` | **Fixture importer:** canonical rejects unknown fields and revalidates in the executor (though accepted-field and writable-field lists disagree); editor sanitizes but allows arbitrary string-valued relationship keys. | `source-level` / `tested` | One accepted-field and writable-field schema. | A diff of the field lists; a dry-run on synthetic fixtures. | Code-only revert. The write-refusing dry-run client stays in place. |
| 9 | `UNDECIDED` | **External event ingress:** editor narrows event types by capability; canonical adds client/envelope checks and rejects conflicting replays. | `source-level` | Namespace ownership; duplicate and race semantics. | Replay and duplicate tests against both rule sets combined. | Keep both protection sets. Revert is code-only. |
| 10 | `UNDECIDED` | **Credentials and chat:** editor has the Google connector, fixed-name OpenAI Secret Manager handling, and tenant bindings (not yet consumed by chat); canonical uses the AI Gateway; both allow unsigned-in chat. | `source-level` | Who may incur provider charges; how the credential is chosen; no silent fallback. | The chat caller's authentication path; confirmation that the binding resolver is unused. | Feature-flag the provider selection. Write-only fixed-name storage stays. No secret moves. |
| 11 | `UNDECIDED` | **Other differences:** editor Codex, credential, and Steward doorbell migrations; canonical triadic events/RPC, dependency overrides, Puppeteer vs Playwright CI. | `source-level` | Accept or defer each item individually. | Per-item scan plus test run on a throwaway branch only. | Each item lands as its own PR, revertable on its own. |

## Global rules for sign-off and execution

- A row moves from `UNDECIDED` to `APPROVED` only when it records:
  1. Final authority rule
  2. Selected implementation
  3. Migration prerequisite
  4. Caller cutover step
  5. Required regression evidence
  6. Security-preserving rollback
- The editor's clean deep scan does not certify canonical Atlas or a combined tree; the combined tree requires a fresh deep scan.
- Execution after approval: one review PR into `atlas` main per group (database, server code, CI), each with a dry-run first. Execution is out of scope for this document.
