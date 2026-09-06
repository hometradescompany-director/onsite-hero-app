# Holonarchy reconciliation — doctrine

`ObservedHolonCapabilityGraphSnapshot` **v0.1**. Human-facing name: *Canonical
Holon + Capability Graph and Reconciliation Ledger*.

## What this module is

A declarative, read-only reconciliation artefact derived from repository
evidence. It records what the architecture currently *is*, what is *claimed*,
and what is *unresolved* — and keeps those three apart.

## What it is not

- Not storage. No tables, no migrations, no writes.
- Not authority. Nothing here grants a permission or a capability.
- Not canon. "Canonical" names the ambition, not the standing of v0.1.
- Not a work order. The migration DAG proposes; it never schedules or executes.

Every claim and every migration item carries
`implementationAuthority: "inspection_only"`. Two guard functions
(`claimsGrantingImplementation`, `executableMigrationItems`) must return empty
in v0.1, and tests enforce that.

## Rules the module encodes

1. **Everything enters as a subject.** Holon status is earned through evidence,
   not assumed. `promotedToHolon` is checked against `eligibleForHolonPromotion`.
2. **Prominence is not Reality.** Route topology, folder structure, navigation
   prominence and commercial usefulness can never, alone, establish Reality
   standing (`NON_ESTABLISHING_SOURCES`).
3. **A connection is a channel.** Every relationship defaults to
   `authorityGrant: { kind: "none" }`. Authority requires an explicit reference.
4. **Capability is not embodiment.** One capability may hold many
   `ServiceExpression`s without acquiring a second truth owner.
5. **Absence is typed.** The Software Hub `AbsenceKind` vocabulary is reused;
   a third absence language is forbidden. `deferred` / `unknown` / `candidate` /
   `provisional` are *standing*, not absence.
6. **Commercial standing is eligibility only.** Never an offering, never a
   commitment.
7. **Projections carry caveats.** Each `ProjectionView` states what it is a view
   of and what it presumes — including the disputed Hub-centric lens.

## Files

- `types.ts` — declarative shapes.
- `discriminator.ts` — Reality / Policy / Projection / Implementation gate.
- `subjects.ts` — 23 inspected subjects with evidence.
- `holons.ts` — records for promoted subjects only.
- `relationships.ts` — observed edges plus the eight relationship invariants.
- `capabilities.ts` — the capability graph, with typed stewardship absence.
- `services.ts` — service expressions of those capabilities.
- `ledger.ts` — reconciliation claims (RC-HUB-001 …).
- `contradictions.ts` — the ranked contradiction queue.
- `migration.ts` — the proposed, non-executing DAG.
- `projections.ts` — six lenses.
- `index.ts` — snapshot assembly and unresolved questions.
- `rehearsal/` — Part Three migration **preflight**: one immutable
  `RehearsalContext` is threaded through hard-stop, ordering, orphan and
  projection evaluators, so a run cannot validate one snapshot while reporting
  another. Full hypothetical post-migration graph simulation remains deferred
  and is typed as such (`POST_STATE_SIMULATION_STATUS`).
- `bounded-identity/` — Part Four-A `HolonCore v0.1`. A bounded **projection**
  over existing identity, parent/founder and genealogy-provenance, stewardship,
  legal/resource ownership, relationship and capability concepts. It is not a
  new primitive, supersedes nothing, and grants nothing: unobserved Hub ancestry
  is `status-unknown` (never `never-existed`), a root Hub records affiliation
  rather than self-parentage, and zero evidenced capability yields authority
  class `none`.

Surface: `/more/architecture/reconciliation` (read-only).
