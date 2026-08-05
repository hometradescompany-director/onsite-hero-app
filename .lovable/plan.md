# CI gate: read-only normalization suite

A dedicated PR check that runs only the guard's normalization/equivalence suites
and fails when any equivalence class regresses. It is separate from the existing
cloud coverage gate so a normalization failure is legible on its own in the PR
checks list, and so it stays fast (the suites run in about a second).

## What the gate runs

Three files, and nothing else:

```text
src/modules/cloud/providers/read-only-normalization.test.ts
src/modules/cloud/providers/read-only-bigquery-syntax.test.ts
src/modules/cloud/providers/read-only-fuzz.test.ts
```

The fuzz suite is included because it shares the same equivalence oracle and a
regression there means the same thing: a statement moved across the policy
boundary.

## Two failure conditions, not one

A plain "tests pass" gate is weak here, because the easiest way to make an
equivalence-class failure go away is to delete the class. So the gate fails on
either of:

1. **Any test failure** — a variant received a different verdict from its
   canonical form, or a refusal lost its `permission_denied` / `policy` taxonomy.
2. **Test-count shrinkage** — the total number of tests across the three files
   drops below a pinned floor. Adding classes is free; removing them requires
   deliberately lowering the floor in the same PR, which shows up in review.

The floor is pinned to the current measured count (currently 133 across the
three files: 45 + 55 + 33) and asserted from the JUnit report the run already
produces.

## Pieces to add

- `vitest.normalization.config.ts` — node environment, `include` limited to the
  three files, JUnit reporter to `test-results/normalization-junit.xml`. No
  coverage; this gate is about verdict equivalence, not line coverage.
- `package.json` script: `test:normalization` running that config.
- `scripts/assert-test-floor.mjs` — reads a JUnit XML file plus a minimum count,
  fails with a clear message naming the expected and actual counts when the run
  reports fewer tests than the floor, and also fails on any recorded failure or
  error so the check cannot pass on a partially-executed run.
- `.github/workflows/normalization-gate.yml` — triggers on `pull_request` and
  pushes to `main`, mirroring the existing cloud gate's shape: checkout,
  `oven-sh/setup-bun@v2`, `bun install --frozen-lockfile`, run the suite, run the
  floor assertion, write a step summary listing the suite counts, upload
  `test-results/` as an artifact on failure.

Concurrency group cancels superseded runs on the same ref, matching the other
workflows. Timeout 10 minutes.

## Step summary

On every run the job writes a short summary: per-file test counts, the pinned
floor, and pass/fail — so a reviewer can see at a glance whether classes were
added or removed.

## Notes

- No production or test file is modified; this is CI plumbing plus one script.
- Making it a required check is a repository setting the user applies in GitHub
  branch protection; the workflow gives the check something to require.

## Verification

Run `bun run test:normalization` and the floor script locally, and report the
counts and both exit codes. Also lint the workflow YAML by parsing it.
