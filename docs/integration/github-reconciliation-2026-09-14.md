# GitHub ↔ Lovable reconciliation — 2026-09-14

Read-only inspection of `hometradescompany-director/atlas` through the linked
GitHub connection, followed by a Lovable-side reconciliation pass. **No GitHub
mutation was performed**: no push, no branch, no PR, no webhook, no settings
change. Nothing was published or deployed.

## Observed heads

| Surface | Commit | Files | Note |
| --- | --- | ---: | --- |
| GitHub `main` | `b64fab92b791334ddb838317a718c3f52d184f37` | 1,389 | PR #15 merge, 2026-09-13 22:33 UTC |
| Lovable HEAD (start) | `5ee9a2280d342cb694dd9fbf3fd9784e9483a91c` | 1,483 | "Fixed Cloud setup guide state" |

The GitHub compare endpoint returns 404 for the Lovable commit: there is **no
shared Git ancestry**. Drift below is therefore content-measured, not
commit-measured. That absence is preserved as typed, not explained away.

## Measured drift

- 37 paths present only on GitHub
- 131 paths present only in Lovable
- 75 paths present on both with differing content

## Resolutions applied (Lovable side only)

| Cluster | Direction | Basis |
| --- | --- | --- |
| Diamond core (`types`, `scope`, `probes`, `report`, `findings`, `guardian`, `executor`, `approvals`, guardian/approvals tests, operator route) | GitHub adopted | Every difference was a strict hardening superset landed by PRs 13–15: URL normalisation and round-trip refusal, non-default-port refusal, cross-origin redirect containment, unknown-probe fail-closed, approval run/target/expiry binding, typed `RetestRecord`. |
| `src/modules/diamond/index.ts` | merged | GitHub's `validateProbeCompleteness` / `permittedNextStandings` exports plus Lovable's implementation- and expansion-receipt exports. |
| `src/modules/diamond/types.ts` | merged | GitHub base plus `TierApproval.targetId` / `.expiresAt` and `DiamondActionInput.runId`, which the hardened Guardian requires and the GitHub type file had not yet carried. |
| `/more/diamond` layout | Lovable kept | Receipt and Expansion tabs and the authorised-preview notice are newer than GitHub. |
| Doctrine: `a1-a1-perspective-lock`, `constitutional-restraint`, `constitution/DOCTRINE.md`, `constitution/lib/accountability.ts` | GitHub adopted | C16 §§8–10 power/proof asymmetry and the Protocol-Integration Dyad incubation probe are GitHub-only additions. Both remain non-promoting: the dyad is a falsifiable probe, A1-A1 stays unresolved. |
| `mem/migrations/inventory.json`, `docs/cohesion-baseline-dashboard.md` | GitHub adopted | The repository carries 73 migrations; the Lovable inventory still claimed 63. This was the long-standing cohesion-gate failure, now resolved by evidence rather than by suppression. |
| `README.md` | merged | Diamond split standing (Lovable) plus the Diamond Security Suite repository boundary (GitHub). |
| `mem/index.md`, `holonarchy/rehearsal/orphans.ts`, cloud, Eyes HUD, Atlas home, software federation, Saint Nick, holonarchy, routes | Lovable kept | Differences are Lovable-newer work not yet on GitHub. |
| 36 GitHub-only files (agent skills, Codex plugin, Forge media-handoff contract v1 + tests, Diamond hardening receipts and tests, twin-engine and dyad reconciliation docs, build-cost snapshot) | GitHub adopted | Additive; no local counterpart. `.lovable/plan.md` deliberately not copied. |

## Validation

- `bunx tsgo --noEmit` — clean.
- `bunx vitest run` — 218 files, 3,385 tests, 0 failures. The previously failing
  migration-inventory cohesion test now passes.

## Still outstanding

The 131 Lovable-only paths (self-provenance, software custody and
extraction-readiness, holonarchy seeds and identity register, provenance
intake, secrets, the Google Cloud pass, subsystem map, library boundary and six
routes) exist only here. They reach GitHub only through an explicitly approved
push; none has been performed.

## Push to main — 2026-09-14

Authorised by Jarrod Cobb. Pushed the Lovable-only work to
`hometradescompany-director/atlas` main.

- Parent: `b64fab92b791334ddb838317a718c3f52d184f37` (PR #15 merge).
- New head: `4a04b09b38c5d61b43683d5eba2ee1fde945ab99` (fast-forward, no force).
- 212 paths written: 148 added, 64 updated. Nothing deleted.
- Content covers self-provenance, custody and extraction readiness, holonarchy
  seeds and identity register, provenance intake, secrets census, the Google
  Cloud pass, the subsystem map, the library boundary, the World Weaver
  campaign-identity declaration, Council/v0 and six routes.
- Re-read after the push: GitHub and the Lovable working tree now agree on
  every tracked path except `.lovable/plan.md`, which exists only on GitHub and
  was deliberately left untouched.
