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
