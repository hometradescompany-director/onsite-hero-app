# Reconcile Lovable Atlas with GitHub main — 2026-10-13

## Observed (read-only, this turn)

- Lovable HEAD: `d93cbd7c…` (2026-10-08, "Completed partial bug fix"), 1,706 tracked files.
- GitHub `hometradescompany-director/atlas` main: `a4148a43…` (2026-10-12 13:04 UTC, merge of PR #189 "Prevent early rate-limit timer wakes from aborting Diamond runs").
- GitHub compare against the Lovable commit returns 404: still no shared Git ancestry. Drift must be measured by content, not commits.
- Open PR #193 (draft, docs-only "V1 executable skills progression") — not merged, not part of main; excluded.
- Per standing memory: PR #28/#34/#24 are not to be revived.

## Step 1 — Dry-run (mandatory gate, no writes)

- Fetch GitHub main's full tree (`git/trees/a4148a43…?recursive=1`) and compute git blob hashes for every local tracked file.
- Classify every path: GitHub-only, Lovable-only, identical, differing.
- For differing paths, fetch both versions and sub-classify: GitHub strict superset, Lovable strict superset, true conflict.
- Group results by cluster (Diamond, doctrine/mem, migrations inventory, CI workflows, Codex, provenance, routes, etc.).
- Write the dry-run report to `docs/integration/github-reconciliation-dry-run-2026-10-13.md` and report counts to you. Stop here for your authorisation.

## Step 2 — Apply on Lovable side only (after you authorise)

- Adopt GitHub-only files and GitHub-superset files (e.g. PR #189 Diamond fix and other merges since `e50bf548…`).
- Keep Lovable-only and Lovable-superset work (Codex slice, codex_documents, provenance notice, screenshot receipt, Swarm seam, homepage).
- Hand-merge true conflicts in small slices; never overwrite wholesale.
- Never copy GitHub's `.lovable/plan.md`; never touch database migrations that GitHub holds but Lovable has not applied without flagging them separately (migrations need their own dry-run).
- Record a dated receipt in `mem/changes/` and update `mem/index.md` baseline line.

## Step 3 — Verify

- `tsgo --noEmit`, focused suites for touched clusters, then full vitest.
- Report any failures honestly; do not suppress.

## Explicit non-actions

No GitHub push, branch, PR, merge or webhook. No publish/deploy. No database changes. A push back to GitHub requires its own dry-run and separate approval.
