# Canonical deferred-seed projection (v0.1) — corrected 2026-09-15

Status: **inspection and guard derivation only**. This register still grants no
runtime, spending, deployment, migration or truth authority by itself.

## Current architecture

`src/modules/holonarchy/seeds/` is the canonical read-only projection over the
seed records that already exist in repository evidence. The rehearsal guard is
no longer a hand-copied literal list. `DEFERRED_SEEDS` is derived from the
present seed register by `derivedDeferredSeedLiterals()` and therefore follows
present standing rather than historical wording.

This closes the stale condition described by the original 2026-09-08 document:
the register and the rehearsal guard are now one shared problem surface. If the
register is incomplete, the derived guard is incomplete too. Coverage therefore
exists to make that incompleteness visible rather than silently preserve two
competing lists.

## Transition semantics

Seed state and authority are deliberately separate.

- Promotion receipts preserve earlier human decisions and identity corrections.
- `SeedTransitionRecord` now represents establishment, capability authorisation
  and incubation authorisation explicitly.
- Establishment never implies every capability is authorised.
- Capability authorisation never implies execution, spending, deployment or
  truth ownership beyond its listed scope.
- A transition record is evidence of a human decision, not a runtime token.

Council/v0 is the first explicit split example: its establishment transition and
its capability-authorisation transition are separate records. The Council may
advise only through the bounded capabilities that are actually evidenced; seat
membership or connectivity creates no new authority.

## Google Cloud incubation

The accepted 2026-08-18 Google Cloud seed-incubation directive is now present in
the canonical register as `seed.google-cloud-incubation`.

Its retained gates remain intact:

- no cloud execution merely because the incubation direction exists;
- execution prerequisites remain fail-closed;
- promotional credit is the spending envelope;
- no cash spend beyond the verified credit envelope without explicit approval;
- research output cannot self-promote into doctrine, truth or deployment state;
- provenance, challenge, export and shutdown requirements remain part of the
  incubation boundary.

The repository already contains Cloud implementation, so the register records a
visible divergence between the deferred incubation authority and observed Cloud
code. That divergence is not an activation because the transition receipt still
withholds execution and spending.

## What this deliberately does not do

- It does not infer permission from code presence.
- It does not convert a relationship, connection or provider integration into
  authority.
- It does not rewrite historical receipts.
- It does not activate unresolved or deferred seeds.
- It does not let coverage findings mutate the register automatically.

## Coverage

`seedCoverage()` compares the canonical register with the derived rehearsal
guard and reports:

- guard literals with no register owner;
- deferred or unresolved register entries that are not guarded;
- divergences that lack a transition receipt.

A current generated snapshot is recorded in
`docs/integration/deferred-seed-coverage-2026-09-15.md`.

## Rollback

Revert the transition/register/documentation commits. Because the guard is
derived from the register, rollback must restore the register and its tests as a
single unit rather than editing a second hand-maintained literal set.
