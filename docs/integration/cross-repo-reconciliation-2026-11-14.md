# Native Atlas cross-repository reconciliation receipt — 2026-11-14 Australia/Brisbane

## Provenance and scope

This is a native project implementation record derived from this project's discussion (13 November UTC / 14 November Australia/Brisbane), supplied pinned observations and final corrections, plus local source inspection. It is not a byte-identical import of ChatGPT's separately saved archival review copy. No external archival file was fetched. Metadata census coverage is complete for ten repositories; operational federation remains unverified.

Holder: Atlas Lovable project `d387b620-9214-499c-9e87-1890a12131ad`, this path. Reviewed base: `5b8d228d653a17378446d28b4c8292b2be3a447c`. Implementation baseline: `eaf47c0dba26f380f36adace89fcb03e1a436752`. Local comparison found only package.json and generated previewAuthStorage.ts changed since review; all four intended files were unchanged. Those unrelated changes were preserved. Hash inequality does not establish ancestry, synchronisation or content-divergence counts.

## Supplied pinned census (not freshly fetched by Lovable)

Raw repository metadata and branch heads were independently read by the discussion contributor; normalized metadata omitted pushed_at. Repository pushed_at may reflect any branch, not main's commit time. The URLs below are evidence locators, not requests made during implementation.

| Repository (owner hometradescompany-director) | Visibility | Branch | Default-branch head | Repository pushed_at (UTC) |
|---|---|---|---|---|
| atlas | private | main | fbd6031dd4e03fd2bbc49d768f90ca68b8f214bd | 2026-11-13T14:41:48Z |
| Swarm-Home-Hub | public | main | abfb7e6397b4d0f2dfdb2e74d34b2adfc0f6bbc2 | 2026-10-18T22:43:04Z |
| homeflow | private | main | 00a08971e3944c49f7476cd399c35ac1d1aae2f1 | 2026-09-24T10:46:56Z |
| trade-hubs | private | main | 04239c88d2d68945709a4a0c232c37b7e34423c0 | 2026-11-13T14:44:33Z |
| property-hubs | private | main | d3cc0e316ae1a4d14b1571a10db51cb2b84d630e | 2026-09-24T10:47:29Z |
| skills-foundry | private | main | 363fd36412db62bb6aa138f21452419bc46f041b | 2026-10-15T08:05:24Z |
| diamond-security-suite | private | main | ab5acf3898801e90ef10e4034e53b5df4f729746 | 2026-10-14T05:57:14Z |
| SEQ-Maps | public | main | ddce01ff3c0a385b095a343173f9cc74c62465a0 | 2026-10-17T08:43:32Z |
| CropZero | private | main | c3175b10f773c456b7cb5282a314acb7089ed61d | 2026-09-24T10:47:24Z |
| Hub-Tech-Codex | public | main | 731ad71f45727ad6e142317388e0af157166143d | 2026-10-17T08:43:00Z |

Sources:
- atlas: metadata https://api.github.com/repos/hometradescompany-director/atlas; head https://api.github.com/repos/hometradescompany-director/atlas/branches/main; pinned revision https://github.com/hometradescompany-director/atlas/commit/fbd6031dd4e03fd2bbc49d768f90ca68b8f214bd
- Swarm-Home-Hub: metadata https://api.github.com/repos/hometradescompany-director/Swarm-Home-Hub; head https://api.github.com/repos/hometradescompany-director/Swarm-Home-Hub/branches/main; pinned revision https://github.com/hometradescompany-director/Swarm-Home-Hub/commit/abfb7e6397b4d0f2dfdb2e74d34b2adfc0f6bbc2
- homeflow: metadata https://api.github.com/repos/hometradescompany-director/homeflow; head https://api.github.com/repos/hometradescompany-director/homeflow/branches/main; pinned revision https://github.com/hometradescompany-director/homeflow/commit/00a08971e3944c49f7476cd399c35ac1d1aae2f1
- trade-hubs: metadata https://api.github.com/repos/hometradescompany-director/trade-hubs; head https://api.github.com/repos/hometradescompany-director/trade-hubs/branches/main; pinned revision https://github.com/hometradescompany-director/trade-hubs/commit/04239c88d2d68945709a4a0c232c37b7e34423c0
- property-hubs: metadata https://api.github.com/repos/hometradescompany-director/property-hubs; head https://api.github.com/repos/hometradescompany-director/property-hubs/branches/main; pinned revision https://github.com/hometradescompany-director/property-hubs/commit/d3cc0e316ae1a4d14b1571a10db51cb2b84d630e
- skills-foundry: metadata https://api.github.com/repos/hometradescompany-director/skills-foundry; head https://api.github.com/repos/hometradescompany-director/skills-foundry/branches/main; pinned revision https://github.com/hometradescompany-director/skills-foundry/commit/363fd36412db62bb6aa138f21452419bc46f041b
- diamond-security-suite: metadata https://api.github.com/repos/hometradescompany-director/diamond-security-suite; head https://api.github.com/repos/hometradescompany-director/diamond-security-suite/branches/main; pinned revision https://github.com/hometradescompany-director/diamond-security-suite/commit/ab5acf3898801e90ef10e4034e53b5df4f729746
- SEQ-Maps: metadata https://api.github.com/repos/hometradescompany-director/SEQ-Maps; head https://api.github.com/repos/hometradescompany-director/SEQ-Maps/branches/main; pinned revision https://github.com/hometradescompany-director/SEQ-Maps/commit/ddce01ff3c0a385b095a343173f9cc74c62465a0
- CropZero: metadata https://api.github.com/repos/hometradescompany-director/CropZero; head https://api.github.com/repos/hometradescompany-director/CropZero/branches/main; pinned revision https://github.com/hometradescompany-director/CropZero/commit/c3175b10f773c456b7cb5282a314acb7089ed61d
- Hub-Tech-Codex: metadata https://api.github.com/repos/hometradescompany-director/Hub-Tech-Codex; head https://api.github.com/repos/hometradescompany-director/Hub-Tech-Codex/branches/main; pinned revision https://github.com/hometradescompany-director/Hub-Tech-Codex/commit/731ad71f45727ad6e142317388e0af157166143d


## Product/project associations

Lovable project observations from list/get metadata:
- Atlas Project: d387b620-9214-499c-9e87-1890a12131ad at 5b8d228d653a17378446d28b4c8292b2be3a447c.
- Home Flow AI: bf557339-512f-4d4a-bd60-035578465ed6 at 43be1b9d22c87e9442925352340764260b17f7f1. Its relation to homeflow is steward-declared in existing federation.ts; GitHub automatic binding is NOT verified.
- Trade Hub Core: d8e6090d-d359-4da3-b103-58e8e9f9455c. The canonical-main/no direct git-sync constraint is documented in trade-hubs issue #5.
- Diamond Defend Fortify: bec95c8f-0369-45c6-80bb-9dfb0fea11ba; similarly named counterpart only until its association is independently established.
- Property Chronicle: b73116ca-0258-4ebb-9b49-12b921eba8eb; candidate counterpart, not proof of sync.
- Skills Foundry - Plugins, Web Hooks & Connectors: 7560b936-c217-4100-bfe3-c0492b41c5fe; candidate counterpart. GitHub README explicitly says Lovable is not automatically synced.
- Swarm Hub Control: 3f54eefc-86c0-41ec-8046-163b9be8308d; a candidate related project, NOT proven canonical repository binding.
- No direct Lovable↔GitHub binding field was returned by list_projects/get_project. Exact bindings, ancestry and drift counts remain not_examined unless a local source supplies attributable evidence.


## Claim-level evidence and ownership

`src/contracts/product-federation/v0/index.ts` owns declaration types and validators; `src/modules/software/federation.ts` owns the combined set and existing HomeFlow, Atlas-local diamond and standalone diamond-security-suite identities. `federation-repository-declarations.ts` extends that same set, not a second registry. Software Hub holds topology/evidence only; product domain truth remains with existing owners.

| Product | Source evidence from discussion | CI execution | Deployment / current auth / tenancy / live transport |
|---|---|---|---|
| Atlas | Main source/declarations inspected; gateway token hashing observed in inspected code | #246 results below are open-PR evidence, not main or this run | not_examined by census; no blanket tenant/auth assurance |
| Swarm Home Hub | Pinned README read; documented adapter/handoff claims | not_examined | not_examined; existing local blockers remain historical claims, not fresh probes |
| HomeFlow | source content not_examined; one README request did not resolve; repository and branch accessible | not_examined | not_examined |
| Trade Hubs | Main nonempty inventory; PR #6 executable GST calculator is separate open-PR evidence; issue #5 canonical main/no direct git-sync | not rerun | not_examined |
| Property Hubs | src/test/site; documented executable lifecycle/passport slices | not rerun | not_examined |
| Skills Foundry | Authored skills, tooling and viewer; local declaration already implemented; README says no automatic Lovable sync | not rerun | not_examined |
| Diamond Security Suite | Pinned README read; existing AtlasDiamondHandoff/v1 declaration; standalone product distinct from Atlas-local diamond | not rerun | not_examined |
| SEQ Maps | Repository/head metadata; source content not_examined | not_examined | not_examined |
| CropZero | Separate proprietary evaluation repository source inventory, not only Atlas src/cropzero | not rerun | not_examined |
| Hub-Tech-Codex | Separate public topology/navigation product source inventory; not Atlas codex_documents module | not rerun | not_examined |

Absence is recorded only with evidence; not_examined, inaccessible, declared and absent are different. Atlas's atlas-event/v1, system_events dedup, Codex provenance and privacy refusal are path-specific existing mechanisms, not demonstrated universal enforcement across products. Endpoints/receivers, authentication/tenant gates, schemas, secret handling and compatibility of remote products remain not_examined unless covered by attributed existing source/receipts. No live or secret probes were performed.

## Main versus open PRs

- Atlas main is the pinned fbd6031d revision, not any open PR head. PR #234 remains separate/open at `42f56dae99ecb3c4de40dc8d29b0d4ecda5281a4`: seven unresolved threads (five P1); review state COMMENTED, body requiring changes, not formal REQUEST_CHANGES. No scheduled or authorised merge.
- #236 is canonical draft architecture proposal; #237 is pending child work. Neither is treated as landed implementation or changed here.
- #246 at `bbf232a0856d0118fbfb770337b81e1eedc72e2e`: contributor reports typecheck, 3,772 tests (40 skipped), build and 32 focused tests succeeded; aggregate checks 7 success / 1 browser-install failure. This is not all CI passed, main evidence, runtime wiring or authority. Issue #247 browser compatibility is separate. Trust, key/device/tenant binding, revocation and checkpoint/rollback remain gates.
- Trade Hubs PR #6 source evidence is not main implementation evidence.

## Newly approved implementation

Earlier three discussion turns were read-only: no source/plan edits or commit. Jarrod's subsequent approval authorises this bounded declaration-evidence/documentation slice only. It corrects September empty claims for Trade/Property Hubs, preserving their attributed historical claims in provenance.supersedes; attaches pinned evidence to existing HomeFlow and both Diamond identities; and corrects Diamond candidate association to typed uncertainty. No new identities, registry, capabilities, ownership, authority, edges, runtime paths or transport were added/promoted. Existing Swarm work.atlas_handoff and control-plane notes were preserved exactly.

The obsolete October plan is replaced, not restored. MTP stays paused: its original 15 October chat history and separately saved archival review copy are references only; its text is no longer in the old plan file. No proposed MTP functions/events are activated. October custody/activation/dry-run receipts remain historical snapshots, not blanket superseded.

## Validation

- Baseline `bun run test:federation`: exit 0; 31 test files passed, 308 tests passed, no failures (1.76s).
- Post-edit `bun run test:federation`: exit 0; 31 test files passed, 308 tests passed, no failures (1.15s). Existing contract tests include duplicate identity rejection and federationViolations() validates the combined set; no wording-only tests were added.
- Initial direct `bun -e` registry import: exit 1, `TypeError: import.meta.glob is not a function` in the existing preview library-manifest module. This is a standalone Bun/Vite compatibility limitation, not a failing federation invariant.
- `bun /tmp/check-federation.ts /tmp/federation-before.json` and `bun /tmp/check-federation.ts /tmp/federation-after.json`: both exit 0; 18 records, 18 unique IDs, zero violations. The transient script stubs only the preview library-manifest title to permit a Bun import; the unmodified federation suite above remains the authoritative Vite-aware validation.
- Temporary before/after semantic comparison: exit 0; same 18 ordered IDs, same ownership, authority, capabilities, contracts, release standing, runtime/edge states and entry points; entire Swarm declaration identical. `git diff --check`: exit 0.
- Requested unmodified `bun run typecheck`: NOT RUN (no exit or counts). The environment's higher-priority instructions prohibit manually running project typechecks and builds; no flags, configuration or package script were changed to bypass this. Baseline and post-edit typecheck therefore remain unverified, not passing.
- Preview build-error log was absent at inspection; no preview build success is claimed.
- Automatic tooling changed `bun.lock` during this turn; no package-install command was run, and that unrelated change is left unstaged rather than restored or included in the bounded commit.
- Intended committed paths: `src/modules/software/federation-repository-declarations.ts`, `src/modules/software/federation.ts`, this receipt, `.lovable/plan.md`, and the instruction-required minimal `roadmap.md` status entry. The resulting commit ID is reported in chat (not embedded self-referentially in this commit).

No live gateway, database, webhook, secret, cross-project or deployment probes occurred. No credit guard blocked the work; actual credit consumption was not measured, so no claim of an exact credit total is made.

## Separately deferred operational gates

1. Verify actual Lovable/repository binding and pinned content divergence without inferred ancestry or automatic sync.
2. Scope #234 remediation/review independently; no automatic merge. #236/#237 stay architecture work.
3. Establish each product's receiver/contract compatibility, auth, tenancy and privacy with separately approved synthetic tests; connection never grants authority.
4. Deployment, secrets, gateway enrolment and Swarm/HomeFlow activation require separate dry-runs and approval; no paid provisioning or autonomous cross-project writes.
5. #246 trust/binding/revocation/rollback and #247 runner compatibility remain independent.

Bounded inventory and declaration correction can be complete while these operational gates remain unexecuted.
