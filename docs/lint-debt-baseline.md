# Inherited lint debt baseline (2026-10-13)

Source: [cohesion baseline run 38343598761](https://github.com/hometradescompany-director/atlas/actions/runs/38343598761), job 115119909613, step 11.

- 18,759 reported problems: 18,711 errors and 48 warnings.
- 18,148 errors and 5 warnings were reported as potentially auto-fixable.
- This is a **snapshot**, not a permanent allowed threshold. Do not interpret ESLint errors as an equivalent number of functional bugs.
- Cohesion checks, full tests, and production build passed on that run. The existing full-repository lint check was explicitly non-blocking.

## Incremental enforcement

The `lint-new-files` workflow checks **newly added** TypeScript files under `src/` and `scripts/` on pull requests. This deliberately does not claim to protect edits to existing files. Full-repository lint remains diagnostic while debt is reduced. Never silently disable security or correctness rules to make the totals green.

## Next phases

1. Capture machine-readable ESLint JSON results from a pinned commit, with per-rule and per-directory counts.
2. Address correctness/security findings first, separately from Prettier-only changes.
3. Fix existing files in small, reviewable directory-scoped PRs; run tests, typecheck and build after each.
4. Expand enforcement from new files to changed files when the relevant directories are clean.
5. Remove the non-blocking full lint exception only once the complete repository is clean.

The guard intentionally uses the PR base ref and a full checkout to compare added files; existing source changes remain an explicit coverage gap.
