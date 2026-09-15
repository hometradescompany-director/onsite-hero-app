# Compass lineage reconciliation — 2026-09-15

Reconciliation of the account-level topology against the live Lovable workspace
after the GitHub baseline repair ("Broken Arrow"). Declarations, tests and
records only: no schema, no migration, no database write, no business data, no
GitHub push, no edit to any other project.

## Architecture gate (pre-write)

- **Owns.** Nothing new. This pass extends the existing Product Federation
  Registry (`src/modules/software/federation.ts`, contract
  `ProductFederationContract/v0`) and adds one pure mapping module.
- **Knows.** Workspace project identity and display names, observed
  2026-09-15; two read-only cross-project snapshots.
- **Emits.** Nothing. The registry is declarative; v0 emits no events.
- **Maintains.** software identity → embodiment → edge state → truth owner →
  lineage. No copied fields; renames are recorded as `supersedes`, never as new
  identities.

Decision order applied: extend the existing registry. No new table, registry,
event family or parallel system.

## Findings

1. **Registry undercount.** The registry declared 9 Lovable projects; the
   workspace holds 12. `Alice Compass` (f9506b3e), `Alice's Compass` (a11ac23f)
   and `Causal Trajectory` (a722b468) had no declaration at all. Silent absence
   is itself drift: absence must be typed.
2. **Diamond contradiction.** `diamond-security-suite` recorded
   `lovableProjectId: never-existed` / `declared_planned`, but the project
   exists as **Diamond Shield Suite** (bec95c8f). The 2026-09-10 declaration is
   preserved and marked superseded.
3. **Display-name drift.** "Reaction Canvas" → **Reaction Studio** (c649fc5e);
   "Hub Architect Helper" → **Skills Foundry — Plugins, Web Hooks & Connectors**
   (7560b936). Same ids, so these are name reconciliations, not new identities.
4. **Status inflation in Compass content.** `Alice's Compass/src/content/map.ts`
   publishes `Property Hubs — Campaign 1 — BUILT` and `Tradie Onboarding —
   BUILT`, which Atlas cannot evidence and which Property Hubs policy forbids;
   it also marks the **Stewardship** spine pillar `PLANNED` while the other four
   read `BUILT`. Recorded as declared uncertainty on the legacy declaration.
   Correcting the Compass side is a separate, unauthorised act.
5. **Two live Compass generations.** Same narrative, different topologies. A
   duplicate-*claim* risk, not a duplicate-truth risk: neither project holds a
   database, a migration or a server function.

## Changes

| File | Change |
| --- | --- |
| `src/modules/software/federation.ts` | Added `alice-compass`, `alice-compass-legacy`, `causal-trajectory`. Corrected `diamond-security-suite` to the real project id with `standalone: declared` and the prior claim in `supersedes`. Recorded both display-name changes as `supersedes` entries. |
| `src/modules/software/compass-status.ts` | New. Pure mapping between the Compass maturity ladder and federation edge states, plus `compassClaimOverstates()`. |
| `src/modules/software/__tests__/federation-registry.test.ts` | Project-count pin now derives from the id table; Diamond pin moved with the evidence; new cases for the Compass pair, Causal Trajectory and renamed identities. |
| `src/modules/software/__tests__/compass-status.test.ts` | New, 7 cases. |

## What recognition does not grant

Declaring Diamond Shield Suite's project id grants it nothing: its Atlas mount
stays `unavailable`, its capability lists stay empty, its truth owner stays
`unresolved`, and `seed.diamond-runtime-expansion` stays deferred. Compass
projects likewise offer and consume zero capabilities.

## Typed absences preserved

- Diamond Shield Suite's contents are uninspected — runtime capability vs shell
  is `unknown`.
- Skills Foundry may have outgrown `tooling`; not inspected, classification
  unchanged.
- Causal Trajectory's relationship to the Atlas causality lens is unassessed;
  `research_programme` is provisional and its truth-owner note is unknown.
- Whether `Alice's Compass` holds content not carried into `Alice Compass` has
  not been diffed.
- Compass campaign vocabulary (Campaign 2 / Campaign 3 / Media Forge) has no
  registry equivalent; only the maturity ladder is mapped.

## Replacement candidates

**None.** No Compass project is architecturally unrecoverable. `Alice's Compass`
is classified `historical_artifact` / `historical` with lineage pointing at its
successor — preserved, not replaced, not deleted.

## Verification

`bunx vitest run src/modules/software/__tests__/` — 22 files, 245 tests, all
passing, including `federationViolations()` returning zero contract violations
with 13 known projects declared. Typecheck clean.

## Rollback

Revert `federation.ts` to its prior content, delete `compass-status.ts` and its
test, and restore the two test pins. No data, schema or external surface was
touched, so the restored tree is identical.

## Next safe action

Inspect Diamond Shield Suite and Causal Trajectory to close their typed
absences, or correct the Compass-side claims — each a separately authorised act.
