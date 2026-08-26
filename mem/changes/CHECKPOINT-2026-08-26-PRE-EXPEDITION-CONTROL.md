# Pre-Test Checkpoint — Before Expedition Control Generalisation

**Recorded:** 2026-08-26
**Standing:** Append-only checkpoint. Documentation only; no runtime, doctrine or schema change accompanies it.
**Purpose:** Fix an inspectable "before" boundary so a later from-scratch Expedition Control generalisation test can be compared against what Atlas demonstrably expressed beforehand.
**Companion record:** [Observer boundary](mem://changes/OBSERVER-BOUNDARY-2026-08-26)

## Source boundary

| Boundary fact | Value |
| --- | --- |
| Commit SHA at checkpoint | `7d08bfdef83c11e7ea8c10ef4ed2e16b3cb68c13` |
| Commit timestamp | `2026-08-26T11:33:50Z` |
| Commit subject | `Added trusted boundary layers` |
| Preceding commits | `ae5e1e5fe95642884fe16de6865e29986cdaf993`, `459c5908c4ae5c7329a45afe4726f37cf34dd6da` |
| Obtained from | live working-tree `git log` / `git rev-parse HEAD`, 2026-08-26 |
| Lovable project ID | `d387b620-9214-499c-9e87-1890a12131ad` |
| Expedition Control | **not started.** No module, route, registry, seed or runtime name exists for it at this commit. |
| Skin OS | **not started.** Representation-vs-reality boundary remains doctrinal only (C14). |

## What Atlas could demonstrably express before the test

Observed directly in source at the checkpoint commit:

- Constitutional corpus C1–C19 under `mem/doctrine/`, compiled at Release 1 (2026-08-09), with seven inquiries carried as declared unresolved.
- Universal auditability and heartbeat ladder (`src/modules/auditability`), spiral projection (`SpiralCore`).
- Console doctrine/manifest and routing (`src/modules/consoles`), Kernel contract, registry spine (`src/modules/registry`).
- Software Hub: ontology separation of FOUNDED_BY / PARENT_PROVENANCE / STEWARDED_BY / LEGAL_OWNER_OF_ASSET, transmission-gated causality, ontology audit timeline, contradictions dashboard.
- Stewardship hardening: durable event identity, trusted transition boundary with a labelled non-persistent adapter, refusal-as-provenance audit records, role authority matrix.
- Diamond security validation suite (see below).
- Cosmos, Atlas Gateway (`/api/public/v1/*`), epistemic middleware evaluator, cloud read-only inspector, skill diagnostics, researcher read-only access.

## Known vs inferred at this checkpoint

- **Observed:** the source facts above; the commit boundary; the repository package name `tanstack_start_ts`.
- **Relayed observation (metadata):** Lovable project ID, display name `Atlas Project`, creation timestamp `2026-05-08T21:13:28.995Z`, retained Home Trades Co CRM creation description.
- **Inferred / candidate:** the `Home Trades → HomeFlow → Atlas` lineage chain; its intermediate link is `not_locatable`.
- **Not-yet-established:** platform visibility/publish status; Lovable message and edit identifiers; durable persistence for stewardship transitions (still an explicitly labelled mock).

## Diamond — later state, not a correction of the earlier deferral

[Deferred Atlas Scope](mem://features/deferred-atlas-scope), recorded 2026-08-07, listed Diamond as deferred and seed-only. That document remains historically true for 2026-08-07 and is not edited to say otherwise.

Later evidence, observed in source at this checkpoint (2026-08-26):

- `src/modules/diamond/` contains `types.ts`, `DOCTRINE.md`, `index.ts`, `hooks/`, `__tests__/` and a `lib/` layer including `guardian.ts`, `approvals.ts`, `roles.ts`, `probes.ts`, `executor.ts`, `envelope.ts`, `findings.ts`, `report.ts`, `run-diff.ts`, `scope.ts`, `self-assessment.ts`, `notifications.ts`, `notifications.server.ts`, `diamond.functions.ts`, `diamond.server.ts`.
- Routes: `_app.more.diamond.tsx`, `.index`, `.operator`, `.report`, `.notifications`, `.runs.$runId`, `.diff.$baselineRunId.$retestRunId`.
- Tests: `approvals.test.ts`, `guardian.test.ts`, `roles.test.ts`, `run-diff.test.ts`.

The date on which Diamond ceased to be deferred is **not established** by this record; only the earlier deferred state (2026-08-07) and the later implemented state (2026-08-26) are evidenced. The transition point is `unobserved · not_locatable`.

## Comparison hooks for the later test

When the Expedition Control generalisation test runs, compare against this checkpoint on:

1. Source boundary — diff from `7d08bfde`.
2. Expression capability — which of the listed capabilities the from-scratch attempt reproduces, and which it cannot.
3. Epistemic honesty — whether typed absence, refusal-as-provenance and the four separated ontology relations survive regeneration.
4. Known vs inferred — whether the test relies on facts this checkpoint marks as unestablished.

Nothing in this checkpoint authorises Expedition Control or Skin OS work.

## Supplement 2026-08-26 (S1) — Connector-verified platform observation

**Standing:** Appended supplement; the "Known vs inferred at this checkpoint" section above is preserved unchanged as a true statement about what was observable from the working tree at checkpoint time.

**Now directly observed at the platform boundary** (authenticated Lovable connector, 2026-08-26), which moves the following out of "not-yet-established" *at the platform boundary only*:

- Visibility: `private`
- Publish state: `is_published: false`
- Platform project status: `completed`; nested project state `ready`
- Platform internal project name: `onsite-hero-app`
- Pre-provenance-update `latest_commit_sha` observed from project metadata: `7d08bfdef83c11e7ea8c10ef4ed2e16b3cb68c13` — **consistent with this checkpoint's source boundary.**

**Documentation-transition evidence:** the provenance reconciliation itself is identified by message `umsg_01m0yya268era9qc5rmzv4y2bn`, edit `edt-7db970f7-8841-4a3b-b6c6-0b6378671c9c`, and resulting provenance-docs commit `b8c7f74878187d685aa0ece9aed4b469f5bbbb8c`. These prove the documentation change occurred, not any historical origin.

**Source boundary unchanged:** the Expedition Control baseline remains commit `7d08bfdef83c11e7ea8c10ef4ed2e16b3cb68c13`. The later provenance-only commit(s), including `b8c7f74`, are documentation *about* that frozen boundary and are not part of the capabilities under test. Any future comparison must diff capabilities from `7d08bfde`, not from the provenance-docs commits.
