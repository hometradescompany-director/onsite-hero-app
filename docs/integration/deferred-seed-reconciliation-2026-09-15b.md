# Deferred seed truth reconciliation — 2026-09-15b

## Scope

Inspection and register reconciliation only. This pass changes no cloud resource,
provider credential, deployment, database row, product authority or doctrine
standing. It does not authorise spend.

## Why this pass exists

The canonical deferred-seed projection was internally consistent with its derived
guard, but incomplete against repository evidence. The August Google Cloud
incubation directive named seeds that were not represented, and several records
still described capabilities as absent after implementation had appeared.

Consistency is not completeness. This pass makes the incompleteness visible.

## Recovered seed identities

### North Star

The only authoritative repository evidence recovered is the Google Cloud
incubation directive, which explicitly says the native definition must be
recovered rather than reconstructed. Recorded as `unresolved_but_guarded`, with
no runtime authority.

### Saint Nick Protocol

The incubation directive records Saint Nick as held/deferred. The repository now
contains a candidate Policy-layer doctrine and a pure-function implementation
under `src/modules/saint-nick/`. No promotion receipt was found. Recorded as a
visible implementation/standing divergence, still guarded.

### Mythic Registry

Atlas contains an integration boundary describing the shape expected from a
Mythic registry and a later occupational identity registry seed, but no evidence
was found that either is the authoritative Mythic Registry itself. Recorded as
`unresolved_but_guarded` with no runtime authority.

### Conversation-as-Graph

The candidate exists explicitly as incubation doctrine and the cohesion baseline
requires it to remain incubating. It is now represented in the seed register and
kept guarded. Existing heuristic references do not count as promotion.

## Corrected stale records

### Atlas Knowledge Contract

The old register said no dedicated runtime module was identified. Repository
evidence now includes `atlas-knowledge/v1`, `src/modules/knowledge/` and the
bounded `/api/public/v1/knowledge` route. The implementation is therefore
observed. Because no seed transition receipt was found, the seed remains deferred
and becomes an explicit divergence rather than being silently promoted.

### Skill Garden

The historical Skill Garden seed closely overlaps the current Skills Foundry
repository, which now owns reusable procedure harvesting, validation, versioning,
testing and export. This pass records that external evidence but does not infer
identity equivalence, succession or promotion. A human lineage decision is still
required.

## Resulting coverage

- 17 seed records.
- 17 derived guarded aliases.
- 0 guard literals without a register owner.
- 0 guarded seed records missing from the derived guard.
- 2 implementation divergences without a transition receipt:
  `seed.atlas-knowledge-contract` and `seed.saint-nick-protocol`.
- Google Cloud remains a third visible divergence, but it already has the
  incubation transition receipt that explicitly preserves execution and spending
  gates.

## Decisions deliberately not made

- North Star is not defined by guesswork.
- Mythic Registry is not equated with the integration seam or occupational
  registry seed.
- Saint Nick is not ratified merely because code exists.
- Atlas Knowledge Contract is not promoted merely because its contract is live.
- Skill Garden is not renamed or silently merged into Skills Foundry.
- No Google Cloud execution or spend is authorised by this reconciliation.

## Next decisions

1. Decide whether the existing bounded Atlas Knowledge Contract implementation
   should receive an explicit establishment/capability transition.
2. Decide whether Saint Nick's pure planning implementation should be formally
   established at an inspection/planning-only ceiling while the doctrine remains
   candidate.
3. Reconcile Skill Garden lineage against Skills Foundry as an identity/successor
   question, not a code-presence question.
4. Use the bounded Google Cloud incubation process to research unresolved seeds,
   with provenance, falsification, reproducibility and explicit spend controls.
