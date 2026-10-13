# Pull request: Lovable-only and conflicting files to GitHub main

This project is the Atlas project in Lovable, so the work runs here. Sending code to GitHub falls under the standing dry-run gate. The plan stops for your approval before anything is pushed.

## Why a fresh dry-run comes first

The 13 Oct dry-run counted 64 Lovable-only files and 33 conflicts. Your numbers are 59 and 44, and GitHub main may have moved since then ("today's GitHub work"). I won't use either set of numbers until both sides have been re-measured.

## Step 1: Dry-run (read-only, no writes to GitHub)

- Pin GitHub `main` to its current head and fetch the full file tree.
- Compare every file by content: identical, GitHub-only, Lovable-only, or differing.
- For each differing file, compare it with the 13 Oct applied state:
  - **GitHub changed it since then:** merge it, keeping GitHub's new work.
  - **Only Lovable changed it:** the Lovable version goes into the pull request.
- Leave out GitHub's plan file, `previewAuthStorage.ts`, `design-system.json`, generated reports and lockfile churn. A lockfile is only included if the dependencies actually differ.
- Find the 10 test files the GitHub Bun run currently skips, and note why each is skipped (config include/exclude, environment, or memory).
- Write the result to `docs/integration/github-pr-dry-run-2026-10-14.md` and report the counts to you. **Stop here.**

## Step 2: Local verification at 4 GB (after your approval)

- Run the full test suite with `NODE_OPTIONS=--max-old-space-size=4096`, including the 10 currently skipped files, plus a full typecheck.
- Fix only real failures, and record each fix.

## Step 3: Open the pull request (only after step 2 passes)

- Create a new branch from current GitHub `main`, for example `lovable/reconcile-2026-10-14`. Push without force, and never overwrite `main`.
- Commit only the files the dry-run approved.
- Open one pull request against `hometradescompany-director/atlas` `main`. Its description will list the file classes, the conflict resolutions, the test results and the dry-run record.
- If the Bun config is what makes GitHub skip the 10 tests, the pull request also changes that config so the GitHub Bun run picks them up.
- No merge, no publish and no database change. You review and merge the pull request yourself.

## Not touched

PRs #28, #34 and #24 stay as they are. No secrets go into the pull request.
