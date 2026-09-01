# Canonical Holon + Capability Graph and Reconciliation Ledger (v0.1)

Inspection-only artefact. No runtime authority, no new truth store, no refactor of
production code in this pass.

## What this produces

Six declarative snapshots, generated from evidence already in the repository
(doctrine under `mem/`, `src/atlas/core.ts` + `genesis.ts`, `src/modules/software/*`,
`src/contracts/*`, federation registry, module tree):

1. Canonical Holon Graph — bounded identities, standing, boundaries, truth owner,
   continuity, relationships.
2. Capability Graph — capabilities as first-class objects, with authority class and
   envelopes, distinct from the interface that delivers them.
3. Service Embodiment map — `ServiceExpression` records; many embodiments, one truth.
4. Reconciliation Ledger — durable `ReconciliationClaim` receipts with standing,
   evidence for/against, `mustNotBeSupersededBy`, implementation authority (default
   `none`/`inspection_only`).
5. Contradiction Queue — typed contradiction kinds, ranked by constitutional →
   authority → truth-duplication → continuity → commercial → cost.
6. Migration DAG — proposals only (KEEP / GENERALISE / DEMOTE_TO_PROJECTION / …),
   each with before/after truth owner, rollback, unresolved questions.

## Grounded starting claims (from files read this pass)

- `src/atlas/core.ts` defines `HubCore` as the per-Hub constitutional unit and states
  every Hub owns exactly one Core. This is the concrete site of the
  "Hub as universal ancestor" assumption. It is **not** deleted: the plan records
  `RC-HUB-001` as CONTRADICTED_AS_UNIVERSAL and proposes generalising to a neutral
  `HolonCore` shape of which `HubCore` stays a valid specialisation.
- `src/modules/software/identity-ontology.ts` already separates identity / parent /
  founder / steward / legal_owner and forbids cross-role inference. The Holon graph
  reuses this rather than re-deriving stewardship semantics.
- `mem/doctrine/four-layers.md` already ratifies Reality / Policy / Projection /
  Implementation. The discriminator is imported, not re-invented.
- `src/modules/software/federation.ts` + `src/contracts/product-federation/v0`
  already hold account-level embodiment states and edge states. The Holon graph
  references those records as evidence; it does not copy their rows.

## Layout

```text
src/modules/holonarchy/
  types.ts               Holon, Relationship, Capability, ServiceExpression,
                         ReconciliationClaim, Contradiction, MigrationItem
  discriminator.ts       Reality/Policy/Projection/Implementation classifier + tests
  holons.ts              first population: Alice, Atlas, A1-A1, Endless Technologies,
                         HTC, HomeFlow, Eyes/Chippy, The Forge, CropZero, Alice Chess,
                         Software Hub, Witness, Diamond, holons/companions, Saint Nick,
                         Cosmos, research/incubation, historical + prototype identities
  capabilities.ts        discovered capabilities (provenance.verify, event.emit,
                         registry.steward, observation.read, federation.declare, …)
  services.ts            ServiceExpressions per capability, with embodimentType
  ledger.ts              ReconciliationClaims incl. RC-A1A1-001, RC-HUB-001
  contradictions.ts      queue derivation + ranking (pure)
  projections.ts         hub-topology, perspective (Alice/Atlas/A1-A1), commercial,
                         federation, continuity, authority, implementation views
  migration.ts           proposed DAG, all items inspection-only
  index.ts
  DOCTRINE.md            what this artefact may and may not do
```

Read-only surface at `src/routes/_app.more.architecture.reconciliation.tsx`
(sibling of the existing federation page): tabs for Holons, Capabilities, Services,
Ledger, Contradictions, Projections, Migration. Rendering only; no mutations,
no writes, no new tables.

## Invariants enforced by tests

- Every relationship carries standing + provenance; `authorityGrant` defaults to
  `none` and a connection never yields permission.
- Every ServiceExpression resolves to an existing Capability; every Capability has an
  owner Holon or an explicitly typed stewardship absence.
- Multiple embodiments of one identity resolve to exactly one `canonicalTruthOwner`.
- Absence is typed (`unknown`, `deferred`, `not_yet_located`) — never blank.
- No projection is the sole reading: deleting a projection module leaves holons,
  relationships, capabilities and provenance intact (regeneration test).
- Discriminator test: no record may be `reality` solely because it is prominent in
  the repository.
- Acceptance tests XV.1–XV.17 encoded as assertions where they are statically
  checkable, and as recorded unresolved questions where they are not.

## Explicitly out of scope this pass

- No changes to `HubCore`, routes, schemas, registries, permissions or the Cosmos map.
- No migrations, no new tables, no new events.
- No commercial offering is created; the commercial catalogue is derived and marked
  eligibility-only.
- No retirement of the existing Hub projection.
