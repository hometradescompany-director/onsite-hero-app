# PR6 Post-Baseline Hardening Record

**Recorded:** 18 August 2026  
**System:** Atlas / Alice / A1A1  
**Standing:** Implementation record for PR #6; acceptance remains subject to review and CI.  
**Parent baseline:** PR #5 merge commit `85f4bce1d628942ce565614fd9bfa243f8b328f2` on `copilot/audit-atlas-git-cohesion-layer`.

## Why this change exists

Four P2 review findings arrived immediately before PR #5 merged into the audit branch. PR #6 closes them as an isolated hardening pass so the baseline remains inspectable and `main` retains a deliberate integration gate.

## Corrective actions

1. **Migration identity becomes content-bound.** The validator recomputes each live SQL file's Git blob SHA using `sha1("blob " + byte_length + NUL + bytes)` and rejects a stale but well-formed 40-character value.
2. **Release boundaries become fail-closed.** Missing, null or non-exact values for sync, operational-token presence, approved claims and Hello World are violations rather than implicitly safe states.
3. **MIG-0035 loses its dead doctrine link.** The unresolved `mem://architecture/registry-framework` reference is replaced with the existing `mem://doctrine/recursive-auditability` record that actually governs the device-registry heartbeat relationship. The historical causal decision remains explicitly unlocated.
4. **Dashboard counts become derived.** Provenance debt and corroborated-purpose wording are rendered from validator metrics rather than hard-coded prose, and missing release-boundary values are displayed as violations.

## Added post-baseline direction

The Google Cloud seed-incubation directive is preserved as a governed, non-runtime record. It authorises no spend and activates no resource. Execution remains gated behind this hardening pass and an explicit human decision.

## Non-goals

- No HomeFlow implementation or repository content.
- No cloud resource creation, billing change or network research run.
- No doctrine promotion.
- No merge to `main`.
- No relaxation of PR #5's release boundary.

## Acceptance checks

- Validator unit tests cover stale and exact Git blob identities.
- Validator unit tests cover omitted and null boundary values.
- Dashboard tests prove counts are derived and unsafe missing states are visible.
- The full repository suite and GitHub checks must be reviewed before promotion.
