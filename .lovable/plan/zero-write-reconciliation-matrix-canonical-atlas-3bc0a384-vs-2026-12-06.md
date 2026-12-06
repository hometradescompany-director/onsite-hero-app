# Zero-write reconciliation matrix: canonical atlas@3bc0a384 vs editor onsite-hero-app@dd168ec9

Purpose: give one decision record for every security-sensitive difference before any sync, import, migration or deployment. Building it writes one review document and nothing else: no source changes, database work, GitHub writes or publishing.

## Deliverable

`docs/reconciliation/security-matrix-2026-12-07.md`, containing the matrix below. Each row is marked UNDECIDED until Jarrod signs it off. The scan and test results it cites are labelled source-level, tested or runtime-verified, and nothing is promoted from one level to a higher one.

## Matrix

| # | Difference | Human decision required | Evidence needed before choosing | Safe rollback |
|---|---|---|---|---|
| 1 | Migration streams: canonical has 85 historical SQL files; editor has 81 SQL files plus 8 Drizzle migrations | Which environment is the target, which stream is authoritative and the single forward order | Read-only dump of the applied migration history from the live database, plus a per-function definition diff (property transfer, device guard) | Rewrite no history. Any new forward migration ships with a paired down-migration that restores the prior function bodies, taken from `pg_get_functiondef` snapshots |
| 2 | Device trust guard: editor 0006 (UPDATE only, trusts a null user, skips when the table is absent) vs canonical (INSERT/UPDATE, explicit trusted roles, aborts when the table is absent) | The trust model, and what happens when `public.devices` is absent | Fresh read-only check that `devices` is still absent; a decision on whether service/null callers are trusted | Keep the guard conditional. Rollback is `DROP TRIGGER`; it creates or removes no table |
| 3 | Property link and transfer permissions: canonical uses named staff roles and a caller-scoped org RPC; editor uses `is_staff` and a privileged resolver | The role matrix for linking and transferring properties | Live `pg_policies` plus role grants; real permission tests: staff in the same org, staff in another org, a non-staff user, a portal user | Keep the atomic actor-checked transfer function. Revert by restoring the prior function definition snapshot. Read policies stay untouched |
| 4 | GitHub Watch / Council: canonical requires admin/owner for Watch and staff for Council status; editor allows creator-run paths and unauthenticated seat status | Who may run, acknowledge and view these | List of the actual callers of each server function; an acknowledgement-scoping test | Code-only: revert the commit. The schedule-scoped acknowledgement stays |
| 5 | Scheduler authentication: editor uses a managed Bearer token (`LOVABLE_CRON_SECRET`, schedule ID 2); canonical uses the `x-github-watch-secret` header | Which contract to keep | Latest HTTP responses for schedule ID 2; confirmation that no other caller exists | Keep legacy job 1 unscheduled but recorded. Roll back by rescheduling the prior contract. Never restore authentication with the publishable key |
| 6 | Quote OTP (editor 0007): the failure counter rolls back when the function raises an exception; direct anonymous/authenticated RPC access is reopened | Failure semantics; server-mediated versus direct calls; tenant authority for relaying a pending code | A persistence test that proves the lockout survives; a concurrency test; a grant audit | Forward fix only (commit the counter before refusing; revoke direct grants). The previous definition is kept for restore |
| 7 | Document intake: editor adds staff, active-org and uploader/path checks plus an immutable-provenance trigger | Compatibility for legacy filenames; how orgs are assigned | Count of existing rows whose paths are non-canonical (read-only); a regression test for privileged callers | Rollback is `DROP TRIGGER` and restoring the prior handler. No row edits |
| 8 | Fixture importer: canonical rejects unknown fields and revalidates in the executor; editor sanitizes but allows arbitrary relationship keys | One accepted-field and writable-field schema | A diff of the field lists; a dry-run on synthetic fixtures | Code-only revert. The write-refusing dry-run client stays in place |
| 9 | External event ingress: editor narrows event types by capability; canonical adds client/envelope checks and rejects conflicting replays | Namespace ownership; duplicate and race semantics | Replay and duplicate tests against both rule sets combined | Keep both protection sets. Revert is code-only |
| 10 | Credentials and chat: editor has the Google connector, fixed-name OpenAI Secret Manager handling and tenant bindings; canonical uses the AI Gateway; both allow unsigned-in chat | Who may incur provider charges; how the credential is chosen; no silent fallback | The chat caller's authentication path; confirmation that the binding resolver is unused | Feature-flag the provider selection. Write-only fixed-name storage stays. No secret moves |
| 11 | Other differences: editor Codex, credential, Steward doorbell migrations; canonical triadic events/RPC, dependency overrides, Puppeteer vs Playwright CI | Accept or defer each item | Per-item scan plus test run on a throwaway branch only | Each item lands as its own PR, revertable on its own |

## Global rules for the matrix

- A row moves to APPROVED only with a named rule, the chosen implementation, its migration prerequisite, the caller cutover step, regression evidence and a rollback.
- The editor's clean deep scan does not certify canonical Atlas or a combined tree; the combined tree needs a fresh scan.
- Execution after approval: one review PR into `atlas` main per group (database, server code, CI), each with a dry-run first. That is out of scope here.

## Technical details

- The only write is the Markdown file above, plus a pointer line in `docs/` if an index exists.
- Evidence queries listed in the matrix are not run in this pass. They are specified for later read-only execution.
