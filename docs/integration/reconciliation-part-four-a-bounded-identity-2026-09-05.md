# Reconciliation Part Four-A — Bounded identity without Hub (RC-HUB-001)

Date: 2026-09-05. Status: **inspection only**. Nothing described here is
implemented in production. No migration, no schema change, no event, no
permission, no runtime authority, no deployment, no merge.

## Why Hub is not the universal ancestor

`RC-HUB-001` recorded that the architecture had been treating "Hub" as the
universal ontological ancestor of bounded identity. The repository does not
support that:

- `src/atlas/core.ts` states "Every Hub owns exactly one Core" — a rule about
  Hubs, not a definition of identity.
- `src/witness/core/identity.ts` and `src/cropzero/sdk.ts` each hold a bounded,
  continuous, provenanced identity with no Hub anywhere in the chain.
- `mem/doctrine/a1-a1-perspective-lock.md` preserves an identity model that is
  perspective-dependent and explicitly not a product, module or deployment.

Hub is therefore **one identity kind among several**, not the parent of the
others. Repository position, route topology and folder layout remain
non-establishing evidence (`discriminator.ts`).

## Why HubCore stays

`HubCore` is a valid, more specific contract for identities that genuinely are
Hubs. It is unchanged by this pass. Compatibility is supplied by an adapter,
`holonCoreFromHubCore`, so `src/atlas/core.ts` was read but never edited.

## Correction pass (2026-09-06)

Four seams found in review were corrected, minimally and in place:

1. Unobserved Hub ancestry is now `status-unknown`, not `never-existed`.
   Non-observation is not proof of nonexistence. Only a root Hub — where
   `HubCore` positively declares no parent — carries `never-existed`.
2. A Hub no longer parents itself. `parentHubRef` is ancestry only;
   Hub membership is recorded separately as `hubAffiliationRef`.
3. Zero evidenced capability now yields authority class `none`, not
   `observational`. No projection can infer observation, advisory, delegated or
   any other authority from missing capability evidence.
4. `HolonCore v0.1` is stated everywhere as a bounded **projection** over
   existing identity / parent-founder / genealogy-provenance / stewardship /
   legal-ownership / relationship / capability concepts. It is not a new
   primitive and supersedes nothing. Role relations are carried through
   separately (`stewardshipRelationRefs`, `provenanceRelationRefs`,
   `legalOwnershipRelationRefs`) rather than collapsed into one string.

Two tests that could not fail were replaced with regressions that do: product
boundaries are compared against the canonical source boundary, and the authority
envelope is compared against the capability graph in every case. A1-A1 coverage
is unchanged and A1-A1 remains active and provisional.

## The neutral primitive — `HolonCore v0.1`

`src/modules/holonarchy/bounded-identity/types.ts`. What a bounded identity
minimally requires, stated without reference to Hub:

| Field | Meaning |
| --- | --- |
| `identityRef`, `name` | reference into the canonical source; never a new id |
| `identityKind` | hub · federation_host · product · protocol · organisation · agent_class · research_programme · perspective · unresolved |
| `boundary` | inside / outside / unresolved |
| `continuity` | horizon (typed absence when undeclared) + lineage refs |
| `stewardship` | responsibility relationship, or typed absence |
| `authority` | authority class + capability ids copied from the capability graph |
| `relationshipRefs` | relationship ids — references, never copied ownership |
| `provenanceRefs`, `standing` | evidence and epistemic standing |
| `parentHubRef` | Hub ancestry **only where it genuinely exists**; otherwise a typed `never-existed` absence |
| `derivedFrom`, `label` | source record and the NOT IMPLEMENTED label |

`HolonCore` is a derived contract, not storage. Every instance is computed at
call time and discarded; deleting it changes nothing canonical.

## Representative identities validated

`representativeIdentities()` derives and checks seven: `htc` (a genuine Hub),
`atlas` (federation host), `alice`, `a1-a1`, `endless-technologies`,
`homeflow` (bounded product) and `research-incubation`. All seven fit without
inventing fields; six carry a typed `status-unknown` absence of Hub ancestry rather than an
inferred parent, and none is reported as never having had one. A1-A1 remains independently identifiable and non-Hub.

## Authority boundaries

Derivation copies the capability envelope already recorded in the capability
graph and may not widen it. No relationship confers permission. The 187
professional identities remain calibration/reference identities and are not
expressible as agents through this primitive.

## Compatibility and rollback

`runCompatibilityHarness()` operates on in-memory snapshots only and checks:
HubCore behavioural equivalence, typed absence of ancestry for non-Hubs, no Hub
capability grant, relationships by reference, unchanged authority, preserved
product boundaries and truth owners, labelled projections and source
immutability. All checks pass.

`exerciseRollback()` is actually exercised: it digests the before-state,
derives the proposed projections, discards them and re-digests. Rollback is
reported `restored_equivalent` only when the restored digest equals the before
digest. A failed rollback blocks any implementation-review outcome.

## Outcome — `unresolved`

The receipt (`RES-RC-HUB-001-2026-09-05`) is append-only and inspection only.
Its outcome is **`unresolved`**, withheld because the repository declares no
steward and no constitutional decision actor for `RC-HUB-001`. The original
claim therefore continues to govern; it is preserved verbatim and is not
superseded.

Remaining contradiction: `cq.hub-universal`. Typed absences: RC-HUB-001
stewardship, decision authority, and the undeclared continuity/stewardship of
Alice, A1-A1, Endless Technologies and research incubation.

## Recommended Part Four-B

Name a steward and decision actor for `RC-HUB-001`, then re-run the same
receipt; only a stewarded, exercised-rollback receipt should ever reach
`resolved_for_implementation_review`. Not implemented here.
