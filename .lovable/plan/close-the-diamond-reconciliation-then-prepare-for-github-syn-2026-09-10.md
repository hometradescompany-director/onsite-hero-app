# Close the Diamond reconciliation, then prepare for GitHub sync

Verified against the current head: the first three items you named are already
implemented and covered by tests.

- `seed.diamond-bounded-interface` — established, bounded implementation under
  `src/modules/diamond/`, receipt `PROM-DIAMOND-IFACE-2026-09-09`.
- `seed.diamond-runtime-expansion` — deferred, `no_runtime`, linked as successor.
- The identity register is derived from `SUBJECTS` (every audited identity once,
  no phantoms).
- `DEFERRED_SEEDS` in `rehearsal/hard-stops.ts` is now derived from records whose
  present standing is `deferred`; the hard-coded list is gone and drift tests pass.

So the remaining work is documentation reconciliation, full validation, and
recording the future standalone Diamond project as a declared plan.

## 1. Reconcile current-facing documentation

- `README.md` (around line 36) still groups Diamond with "recorded seeds only".
  Rewrite that sentence to state the present split: bounded interface implemented
  and authorised at defensive scope; runtime expansion deferred.
- `docs/integration/deferred-seed-register-2026-09-08.md` and the other dated
  integration documents stay untouched as history. Add one new append-only note,
  `docs/integration/diamond-state-reconciliation-2026-09-10.md`, recording the
  split, what supersedes what, and which statements in earlier dated documents
  are superseded rather than wrong-at-the-time.
- `mem/features/deferred-atlas-scope.md`: append a short current-state paragraph;
  do not edit the 2026-08-07 boundary text.
- `mem/index.md`: confirm the Core entry matches the reconciled wording.

## 2. Record the future standalone Diamond project

New Lovable project "Diamond Security Suite" with its own GitHub repository will
take the existing Diamond code forward and harden from there. Record it now as a
declaration only — no project creation, no code move, no repository:

- Add a `declared_planned` embodiment entry for `diamond-security-suite` in the
  existing federation registry (`src/modules/software/federation.ts`), naming the
  Atlas-side bounded interface as predecessor and the future project as the
  intended standalone embodiment. Repository URL, deployment and edge status stay
  typed absences (`not-yet-declared`), not guesses.
- Do not change Diamond's current truth ownership or grant any authority; a
  declared future embodiment implies nothing at runtime.
- One test asserting the declaration exists, is `declared_planned`, carries typed
  absences, and grants no authority.

## 3. Validation before any sync

Run in order and fix only regressions this pass causes:

- targeted holonarchy / software / contracts / diamond suites
- full test suite
- typecheck
- build

## 4. GitHub sync

Not performed in this pass. Once the above is green, the sync becomes a separate
authorised step, and Diamond Security Suite is created as its own project from
that point — not as part of this reconciliation.

## Technical notes

Files expected to change: `README.md`,
`docs/integration/diamond-state-reconciliation-2026-09-10.md` (new),
`mem/features/deferred-atlas-scope.md`, `mem/index.md`,
`src/modules/software/federation.ts`, plus one federation test file.

No schema, migration, permission, event, or runtime change. No historical record
is edited in place; reconciliation is append-only.
