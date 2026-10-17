# Cross-repository reconciliation: Atlas and related projects

Plan only. Nothing is restored, overwritten, deployed, published, migrated or written into another project. Credentials are never shown. PRs #234, #236 and #237 are not touched. The earlier plan for Lovable as a decision route is paused, not discarded.

## What is verified vs unknown

Sources: a GitHub repository listing taken today (it returned 200 and the first entry was `Swarm-Home-Hub`; the full list did not parse within budget), Atlas's federation declarations (`src/modules/software/federation-repository-declarations.ts`) and the dated receipts.

| Project | Canonical repo | Branch / divergence | Receivers / auth | Status |
|---|---|---|---|---|
| Atlas | `hometradescompany-director/atlas` (private) | main `fbd6031d…` (PR #232); Lovable has no shared git ancestry with it, so it is compared by content; PR #234 is open | `/api/public/v1/*`, `atlas_gw_` bearer tokens stored as hashes, tenant-scoped database rules | verified (as of 14 Oct) |
| Swarm Home Hub | `Swarm-Home-Hub` (public) | not re-checked | Atlas→Swarm `atlas-swarm-handoff/v1`; Swarm→Atlas `swarm.work.result`; `SWARM_HANDOFF_URL`/`_TOKEN` not set; no deployed host | repo verified today; runtime blocked |
| HomeFlow | Lovable project `bf557339…`; GitHub repo unknown | unknown | `homeflow` gateway client (narrow capabilities); signed webhook secrets not set (4 names) | client verified; webhooks blocked |
| Trade Hubs | `trade-hubs` | empty (19 Sep) | none | declared only |
| Property Hubs | `property-hubs` | empty (19 Sep) | none | declared only |
| Skills Foundry | `skills-foundry` | not re-checked | none | declared only |
| Diamond Security Suite | inside Atlas (`src/modules/diamond`); standalone repo unknown | n/a | no gateway client | unknown |
| SEQ Maps | unknown | unknown | no gateway client | unknown |
| CropZero | inside Atlas (`src/cropzero`, exported package) | n/a | no live receiver | evaluation package only |
| Hub Tech Codex | inside Atlas (`codex_documents`, `/more/codex*`) | in PR #234 | members-only, append-only | verified in Lovable; not yet on GitHub main |

Shared rules apply everywhere. Events use `atlas-event/v1` into `system_events` with a duplicate-protection key. Evidence carries Codex-style origin details and records what is missing. Secrets are stored by name only. The privacy check refuses personal details (422).

## Ordered plan, lowest risk first

1. **Read-only repo census.** For each repository, record its visibility, default branch, latest commit and last push. Then compare that with the federation declarations. Any mismatch is recorded as typed drift; nothing is fixed.
2. **Identify unknown repos.** Use the workspace project list to find the GitHub links for HomeFlow, SEQ Maps and Diamond. Each one stays `unknown` until it is checked.
3. **One receipt.** Write the results to `docs/integration/cross-repo-reconciliation-2026-10-17.md`, stating for each project what was verified and what is unknown.
4. **Unblock live connections** (needs your action, one at a time): deploy Swarm, then set its address and token; set up the HomeFlow shared secrets; set up the storage keys for screenshots. Each step gets its own check-first run.
5. **New gateway clients** for Diamond, Skills Foundry and SEQ Maps. Only when a real receiver exists, and each one needs your approval separately.
6. **Merge PR #234 on GitHub** (your review), then re-measure the drift.

## First action after approval (within remaining credits)

Do step 1 plus step 3: make one read-only GitHub listing call and write the one receipt file. There are no code, database or cross-project writes. Each repo that I cannot read is recorded as `unknown` and not guessed.

## Explicitly not done

No new projects. No pushes to GitHub. No publishing. No changes to the database. No token issuance. No writes into another project.
