# Canonical deferred-seed projection (v0.1) — 2026-09-08

Status: **inspection only**. No migration, no schema change, no event, no
permission, no runtime authority, no registry sync, no deployment, no merge.

## What this is

`src/modules/holonarchy/seeds/` is a projection over records that already
exist at head `c70abd03df22e5d74344cc42c70252128839665a`:

- `mem/features/*` seed records,
- the hand-copied `DEFERRED_SEEDS` literal set in
  `src/modules/holonarchy/rehearsal/hard-stops.ts:13-17`,
- observed module/route presence under `src/`.

It owns no truth. Every entry carries stable id, aliases (including the exact
guard literals), source records, standing, runtime ceiling, observed
implementation, predecessor, successor and transition receipt — each missing
value as a typed absence reusing the Software Hub `Field` / `AbsenceKind`
vocabulary. No second absence language was introduced.

## What it deliberately does not do

- It does not modify `DEFERRED_SEEDS`. The guard is unchanged and is still the
  only thing the rehearsal evaluator reads.
- It is not imported by any evaluator, route, server function or UI.
- It asserts no promotion, merge or supersession. Presence of code is evidence
  of code, never evidence of authorisation.

## Divergences recorded, not resolved

| Seed | Written record | Observed | Alignment |
| --- | --- | --- | --- |
| Diamond runtime expansion | deferred (`mem/index.md:53`) | `src/modules/diamond/` exists | `divergent` |
| Wearable / HUD | deferred (`mem/features/deferred-wearable-hud.md`) | `/more/eyes-hud` route + tests | `divergent` |

Neither has a transition receipt. `seedCoverage()` reports both as
`DIVERGENCE_WITHOUT_RECEIPT`. Resolution requires a human decision actor;
this projection may not infer one.

## Coverage findings

`seedCoverage()` also reports `REGISTER_SEED_NOT_GUARDED` for every recorded
seed the rehearsal guard does not name — including the wearable HUD, the Atlas
knowledge contract, deferred Atlas scope, Mythic Senate and Skill Garden. A
rehearsal touching those subjects would not currently fail closed. Replacing
the hand-copied guard set with the register is a separate step and is **not**
authorised by this pass.

## Rollback

Delete `src/modules/holonarchy/seeds/`, its test and this document. Nothing
else references them, so the restored tree is identical.

---

## Append-only correction — 2026-09-15 (Compass lineage reconciliation)

The "Declared future embodiment" line recorded in the Diamond receipt of
2026-09-10 — that no project named Diamond Security Suite existed — is
**superseded**, not erased. Project `bec95c8f-0369-45c6-80bb-9dfb0fea11ba`
exists in the workspace as **Diamond Shield Suite**. The federation registry now
carries that id with `standalone: declared`.

Recognition grants nothing. The Atlas mount stays `unavailable`, capability
lists stay empty, truth ownership stays `unresolved`, and
`seed.diamond-runtime-expansion` remains **deferred**. The project's contents
are uninspected and recorded as a typed absence.

Evidence: `docs/integration/compass-lineage-reconciliation-2026-09-15.md`.
