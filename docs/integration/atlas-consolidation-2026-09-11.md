# Atlas consolidation, library-boundary hardening & extraction readiness — 2026-09-11

Bounded architecture/reconciliation pass. No extraction, no publication, no
deployment, no schema migration, no GitHub sync, no permission expansion, no
promotion of any deferred system, no A1-A1 reclassification.

## 1. Library / workspace semantics

`.lovable/meta.yaml` records a private, unpublished, local design-system project
(`@ws-.../d387b620-...`). `.lovable/sources.yaml` previously pointed at
`src/atlas/index.ts`; the generated `src/index.ts` re-exported roughly 200
modules including auth, Supabase, permissions, Gateway, Diamond and
HomeFlow-sync internals. Being TypeScript-exportable had become the whole
admission test.

Now: `src/library/boundary.ts` is the declarative, **default-deny** boundary.
Every module is `public_workspace_contract`, `internal`, `deprecated`,
`candidate` or `unresolved`, each with a rationale. `src/index.ts` exports
exactly the approved set — design-system primitives, a few product-free shared
UI components, and the versioned contracts (`atlas-host-contract.v1`,
`atlas-knowledge/v1`, `atlas-snapshot-adapter/v1`, `homeflow-boundary/v1`,
`product-federation/v0`). `.lovable/sources.yaml` points at the curated barrel.

Compatibility is recorded, not shimmed (`COMPATIBILITY_NOTE`): removed symbols
remain importable from their own module paths; they are simply no longer a
cross-project contract. A shim would rebuild the surface being removed.

## 2. Deferred-seed evidence is no longer circular

`register.ts` cited `rehearsal/hard-stops.ts` as evidence of deferral, while the
guard derives its literals from the register's standing. That loop is not
evidence, and all four citations are removed.

`deferralEvidence(seed)` now derives `independent` /`unresolved_but_guarded` /
`not_applicable`. Threshold Guardian and Diamond runtime expansion hold
independent doctrine and receipt provenance. Ethical Review Panel and Traffic
live control now carry the explicit standing `unresolved_but_guarded`: still
guarded, honestly unevidenced, and visible as such rather than falsely supported. `circularEvidenceSeeds()`
must stay empty, and a test enforces it.

## 3. Diamond

- `RC-DIAMOND-002` is now indexed against `seed.diamond-runtime-expansion`, not
  the topical alias `diamond`, so the readiness claim cannot be read as
  attaching to the bounded interface.
- The implementation receipt separates `governingReceipts` from
  `historicalReceipts`. A receipt that a later receipt corrects (e.g.
  `PROM-DIAMOND-2026-09-08`) is preserved forever and names its corrector, but
  it no longer governs. Preservation is not governance.
- Standing is unchanged: bounded interface established, runtime expansion
  deferred at `no_runtime`.

## 4. Saint Nick — disposition vocabulary

`opened_later` was folded into `accepted[]`, manufacturing a decision the
recipient had not made. The delivery ledger now distinguishes:

- `accepted` — opened and applied,
- `openedNotAccepted` — delivered, received, undecided,
- `declined`, `failed`, `outstanding`,
- `complete` (everyone reported) versus `decided` (everyone reached a terminal
  decision).

Receipt = delivery proven. Acceptance = a decision. Activation remains a further
self-reported step (`ChimneyState.activated`) and is still not inferred.

## 5. Rehearsal — one snapshot per run

`orphans.ts` called `buildReceiptsAudit()` directly while every other evaluator
read the shared context, so a run could validate one snapshot and report on
another. The audit is now a field of `RehearsalContext`, resolved once per run
and injectable in tests. The module remains honestly named `rehearsal_preflight`;
post-state simulation is still deferred.

## 6. Typed absences preserved

- HomeFlow independent GitHub repository: `searched with no adequate match`.
- HomeFlow deployment: preview only, unpublished.
- Saint Nick fixture books TBM/TFP/TBP-90D-2026-05-01:
  `recovered_external_not_mounted`.
- Ethical Review Panel and Traffic live control: no independent deferral record;
  provenance cleanup classifies both `unresolved_but_guarded` without changing
  their fail-closed runtime ceilings.
- `diamond-security-suite`: planned declaration only; no repository, no project.

## 7. Extraction order (recommendation only — nothing extracted)

1. **Diamond → diamond-security-suite.** Highest readiness: bounded scope, its
   own seed identity, `RC-DIAMOND-001`/`002` receipts, a planned registry
   declaration, and a deferred successor that must NOT travel with it.
2. **HomeFlow.** Blocked on the typed repository absence; the federation
   declaration and `homeflow-boundary/v1` are ready, custody is not.
3. **Hubs.** Needs a subsystem dependency map before it can leave.
4. **CropZero SDK.** `candidate` only; its release lifecycle is undeclared.

Atlas keeps constitutional, provenance, federation and identity truth in all
four cases.

## 8. Contradictions left open

- Ethical Review Panel / Traffic live control have no independent written
  standing record. Both are explicitly unresolved and guarded; neither is
  represented as doctrinally deferred.
- The cohesion-inventory suite fails on missing 2026-08-28 migration files —
  pre-existing and unrelated to this pass.
- `src/atlas/index.ts` is `deprecated` but still the internal app barrel.

## Highest-value next step

If either system is ever reconsidered, require an independent human-authored
standing record before changing its guard. This cleanup supplies no actor,
ratification, promotion or activation.

---

# Execution checkpoints (SHA `e62818b5c355f453ba8123918499873b12da3ea0`)

## Slice 1 remainder — A/B/C/D/E classification + dependency map — COMPLETE
Files: `src/atlas/subsystems.ts`, `src/atlas/__tests__/subsystems.test.ts`.
Command: `bunx vitest run src/atlas` → 13 tests passed. `bunx tsgo --noEmit` clean.
Deliverables: `SUBSYSTEMS` (A–E), `BOUNDARY_EDGES` (authoritative side, read-only vs
executable), `MUST_NEVER_CROSS`, `atlasOwned()`, `productOwned()`, `unclassifiedModules()`.

## Slice 4 — HomeFlow canonical evidence — COMPLETE
Files: `src/modules/software/homeflow-evidence.ts`, `evidence-intake.ts`,
`src/routes/_app.more.software.evidence.tsx`, tests
`__tests__/homeflow-evidence.test.ts`, `__tests__/evidence-intake.test.ts`.
Repository observed directly 2026-09-11 (private `hometradescompany-director/homeflow`,
id 1362078936, branch `main`). The 2026-09-09 no-match search is preserved as historical
only; a failed search never established absence. Production deployment stays a typed absence.

## Slice 5 remainder — Saint Nick disposition / acceptance provenance — COMPLETE
Files: `src/modules/saint-nick/types.ts`, `lib/disposition.ts`, `lib/eligibility.ts`,
`lib/wisdom.ts`, `lib/receipts-audit.ts`, `index.ts`, `__tests__/disposition.test.ts`
(+ fixture updates in four existing suites).
Delivery, decision and activation are now separate axes; an `accepted` stage fails closed
without a named decider, time, authority basis and provenance reference. Recovered
external/unmounted fixtures preserved unchanged.
Command: `bunx vitest run src/modules/saint-nick` → 9 files / 82 tests passed.

## Slice 6 remainder — HolonCore invariants, observer semantics — COMPLETE
Files: `src/modules/holonarchy/__tests__/holon-core-invariants.test.ts`,
`src/modules/self-provenance/__tests__/observer-semantics.test.ts`,
`historical-ingestion/{types,projection,calibration,emission,reconcile}.ts`,
`holonarchy/bounded-identity/derive.ts`.
Historical reconstruction vocabulary is now `recordable | corroborated |
admissible_as_derived | withheld`; only `admissible_as_derived` is emission-eligible.
Post-migration graph simulation remains explicitly deferred.
Command: `bunx vitest run src/modules/self-provenance src/modules/holonarchy
src/modules/saint-nick` → 20 files / 297 tests passed.

## Slice 7 — custody, dry-run honesty, transfer, Guardian — COMPLETE
Files: `src/modules/software/github-mirror/mirror.ts`, `mirror.server.ts`,
`src/modules/self-provenance/historical-ingestion/custody-gate.ts`,
`src/modules/self-provenance/lib/guardian.ts`, `index.ts`,
`src/modules/software/truth-owner-transfer.ts`,
tests `__tests__/truth-owner-transfer.test.ts`,
`self-provenance/__tests__/guardian-custody.test.ts`, `guardian.test.ts`.
Corrections: an unread remote tree now reports `unknown`, never `diverged`; the durable
last-successful-backup timestamp advances only when the event actually persisted; an
`already_present` custody claim without a recorded observation is refused; every counted
review must carry authority basis, provenance reference and time; unratified dissent is
preserved as evidence rather than acting as a silent veto, while a ratified dissent blocks;
the constituted-panel requirement accepts evidenced constitution and otherwise stays
fail-closed; truth-owner transfer distinguishes `transferred` from
`duplicated_not_transferred`.
Command: `bunx vitest run src/modules/software src/modules/self-provenance
src/modules/holonarchy src/atlas` → 39 files / 559 tests passed. `bunx tsgo --noEmit` clean.

## Slice 8 — extraction readiness + final report — COMPLETE
Files: `src/modules/software/extraction-readiness.ts`,
`__tests__/extraction-readiness.test.ts` (18 files / 239 tests passed in
`bunx vitest run src/modules/software`).

---

# Final report

## A. CURRENT ATLAS ROLE
Atlas is the constitutional orchestration layer and substrate: identity, events,
relationships, evidence, stewardship. It also still physically hosts HTC hub domain
code (`fused_pending_extraction`) and a bounded Diamond console. It is not a CRM and
not the canonical owner of HomeFlow product truth.

## B. SHOULD REMAIN IN ATLAS
entity-core identity, event spine, relationships, permissions vocabulary, provenance
and evidence envelopes, continuity, epistemic standing, reconciliation, the Holon
template registry (187 templates), Saint Nick knowledge distribution, Threshold
Guardian doctrine, shared integration contracts, topology/catalogue, observer and
projection infrastructure.

## C. SHOULD EVENTUALLY LEAVE
Hubs (HTC domain workflows), Diamond Security Suite (bounded console only), and the
CropZero SDK candidate. HomeFlow has already left; only its Atlas-side seam remains.

## D. SHARED CONTRACT SURFACE
`homeflow-boundary/v1`, `AtlasHostContract/v1`, the read-only `atlas-provider`
contract, the event/provenance envelopes, and the curated `src/index.ts` library
boundary (default-deny).

## E. CURRENT CONTRADICTIONS (ranked)
1. Hub domain truth and Atlas substrate share one database and one auth surface.
2. Ethical Review Panel and Traffic remain `unresolved_but_guarded` with no
   independent standing record.
3. `src/atlas/index.ts` is classed `deprecated` yet is still the internal barrel.
4. The cohesion-inventory suite fails on missing 2026-08-28 migration files
   (pre-existing, unrelated to this pass).

## F. EXTRACTION READINESS
HomeFlow low risk (already independent, repository observed, production deployment a
typed absence); Diamond moderate (no repository yet, deferred successor must not
travel); Hubs high (no boundary, no repository, no independent database or auth).
Twenty-field detail lives in `src/modules/software/extraction-readiness.ts`.

## G. SELF-HOSTING READINESS
Not attempted. Would require an independent database and auth per extracted product,
a custody/deployment flow that does not rely on the Lovable project surface, and a
rollback/DR plan anchored on the immutable custody commit.

## H. DEFERRED WORK
seed.diamond-runtime-expansion; seed.wearable-hud-ar; post-migration graph
simulation; the constituted independent review panel; Hubs boundary separation;
publication and GitHub synchronisation.

## I. NO-CLAIMS
This pass extracted nothing, published nothing, deployed nothing, created no
repository, mutated no GitHub state, ran no schema migration, promoted no deferred
seed, expanded no permission or runtime authority, reclassified no A1-A1 identity,
created no new truth store, and rewrote no history. Readiness is assessment, not
permission.
