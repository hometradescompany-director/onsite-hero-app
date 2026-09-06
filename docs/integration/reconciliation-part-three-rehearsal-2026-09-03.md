# Reconciliation Part Three — migration rehearsal (2026-09-03)

`MigrationRehearsal v0.1`, implemented at `src/modules/holonarchy/rehearsal/`.
Inspection only. No production migration was executed, no truth ownership moved,
no deferred system was activated, and no runtime authority was granted.

## What the rehearsal proves

- Every item in the existing non-executing migration DAG receives exactly one
  receipt, with a stated outcome, withheld reasons, rollback method, validation
  method and before/after ownership projection.
- Hard-stop conditions fail closed. Duplicated ownership, missing provenance,
  supersession violations, A1-A1 loss, calibration-identity authority, product
  boundary collapse, projection-as-truth, relationship-as-permission, deferred
  seed activation, missing rollback, PII crossing and unapproved schema change
  each produce a typed refusal with an exact reason.
- Dependency ordering is derived only where dependencies are valid. A cycle is
  preserved as a contradiction; no ordering is invented.
- The rehearsal is deterministic for a given clock input and mutates none of the
  source snapshots. Deleting its output leaves the canonical graphs and the
  ledger byte-identical.

## Correction (2026-09-06): preflight, and one snapshot per run

The run is labelled `rehearsal_preflight`. It evaluates each proposed item
against the current graph; it does not simulate a hypothetical post-migration
graph, and that simulation stays deferred
(`POST_STATE_SIMULATION_STATUS`). Every evaluator — hard stops, ordering, orphan
detection and projections — now receives the same immutable `RehearsalContext`
instead of importing module-global ledger/contradiction/graph state, so one run
can no longer validate one snapshot while reporting another.

## What it cannot prove

- That any item is safe to implement. `safe_for_later_review` means "eligible to
  be reviewed", never "authorised". The word `accepted` is deliberately absent
  from the outcome vocabulary for exactly this reason.
- Any record-level behaviour, measured benefit, or throughput claim: the fixture
  payloads are not mounted, so the pass is structural.
- That an unstewarded capability has an owner, or that an undeclared truth owner
  exists. Those remain typed absences.

## Evidence classes used

`observed` (repository files read directly), `declared` (doctrine and contract
statements), and typed absence from the Software Hub `AbsenceKind` vocabulary.
No inferred evidence was promoted to observed, and no evidence class was
invented.

## Fixture coverage

Four fixture identities were expected. Three are registered in the existing
Saint Nick source registry as `recovered_external_not_mounted`
(`TBP-90D-2026-05-01` TestBrush, `TFP-90D-2026-05-01` TestFlow,
`TBM-90D-2026-05-01` TestBuilt). The fencing business (owner plus two employees)
has no registered book: recorded as `cannot-locate` with the searched locations
listed, not merged into another fixture and not substituted.

One discrepancy is recorded rather than reconciled: Part Three describes
TestBrush as a solo painter, while the registered manifest describes a
three-painter operation plus office/admin.

No fixture payload is mounted, so any conclusion requiring rows is out of scope
for this run. Structural conclusions — classification, ordering, hard stops,
ownership projections, orphan detection — remain valid without them.

## Unresolved contradictions

Unchanged from Part Two: the nine ranked entries, including Hub-as-universal-
parent, HTC fusion, embodiment versus truth owner, the unstewarded
`cap.image.transform`, duplicated typed-absence vocabularies, and the flattened
perspective model.

## Typed absences

Undeclared truth owners on the CropZero and absence-mapping items, the
unregistered fencing fixture, and the unmounted payloads of the three registered
fixture books.

## Rollback assumptions

An item is treated as independently reversible only when it states a rollback
that can be exercised. `Not applicable` is not a rollback: for a changing item
it is a deferral condition. Items classified `KEEP`, `DEFER` or `DO_NOT_TOUCH`
propose no change and are reversible by definition.

## The boundary between safe_for_later_review and implementation authority

`safe_for_later_review` asserts only that a proposal survived every hard stop
using currently available evidence. It creates no schedule, no approval, no
permission and no obligation. Implementation authority would require: a named
steward accountable for the change, an exercised rollback, a validation that
observes the claimed benefit, and an explicit authorisation recorded outside
this artefact. None of those exist in this pass.
