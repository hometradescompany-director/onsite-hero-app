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
owner Holon or an explicitly typed

# Canonical Holon + Capability Graph and Reconciliation Ledger (v0.1)

&nbsp;

INSPECTION-ONLY ARCHITECTURAL RECONCILIATION

&nbsp;

This pass may inspect, classify, derive, compare, render and propose.

&nbsp;

This pass may NOT:

- create runtime authority

- create a new canonical truth store

- create database tables

- alter schemas

- alter permissions

- alter registries

- emit new runtime events

- migrate production state

- refactor HubCore or other production architecture

- silently promote provisional doctrine

- declare unresolved subjects to be Holons

- invent capabilities without evidence

- infer authority from connection

- resolve contradictions by preference

- retire existing architectural models by omission

&nbsp;

A read-only architecture inspection route is permitted because it does not mutate

production state.

&nbsp;

The generated graph is an OBSERVED architectural snapshot derived from evidence.

It represents the best evidenced reconstruction currently available.

&nbsp;

It does not become canonical merely because this module exists.

&nbsp;

Internal name:

&nbsp;

ObservedHolonCapabilityGraphSnapshot

&nbsp;

Human-facing artefact name:

&nbsp;

Canonical Holon + Capability Graph

&nbsp;

&nbsp;

============================================================

1. WHAT THIS PASS PRODUCES

============================================================

&nbsp;

Six declarative outputs derived from evidence already present in the repository:

&nbsp;

1. Observed Holon Graph

&nbsp;

   Bounded identities sufficiently evidenced as Holons, including:

   - standing

   - boundaries

   - truth ownership

   - continuity

   - relationships

   - provenance

   - uncertainty

&nbsp;

2. Capability Graph

&nbsp;

   Capabilities represented as first-class architectural objects, including:

   - provider

   - consumers

   - authority class

   - purpose

   - permission envelope

   - temporal envelope

   - jurisdiction

   - provenance requirements

   - possible embodiments

&nbsp;

   A capability remains distinct from the interface or product through which it

   is delivered.

&nbsp;

3. Service Embodiment Map

&nbsp;

   ServiceExpression records allowing one Capability to be expressed through

   multiple embodiments while retaining one truth owner.

&nbsp;

4. Reconciliation Ledger

&nbsp;

   Durable ReconciliationClaim receipts containing:

   - statement

   - standing

   - evidence for

   - evidence against

   - contradictions

   - supersession relationships

   - mustNotBeSupersededBy

   - implementation authority

   - resolution conditions

&nbsp;

5. Contradiction Queue

&nbsp;

   Typed contradictions ranked by:

&nbsp;

   constitutional consequence

   → authority consequence

   → truth duplication risk

   → continuity loss risk

   → commercial consequence

   → implementation cost

&nbsp;

6. Migration DAG

&nbsp;

   PROPOSALS ONLY.

&nbsp;

   Migration classifications may include:

&nbsp;

   KEEP

   GENERALISE

   DEMOTE_TO_PROJECTION

   EXTRACT

   FEDERATE

   MERGE

   SPLIT

   RENAME

   RECONCILE

   DEFER

   REMOVE_IMPLEMENTATION_ONLY

   DO_NOT_TOUCH

&nbsp;

   No migration item authorises implementation in this pass.

&nbsp;

&nbsp;

============================================================

2. SOURCE EVIDENCE

============================================================

&nbsp;

Initial evidence sources include:

&nbsp;

- doctrine under mem/

- src/atlas/core.ts

- src/atlas/genesis.ts

- src/atlas/projection-tree.ts

- src/modules/software/*

- src/contracts/*

- ProductFederationContract/v0

- federation registry

- identity ontology

- module topology

- architecture reconciliation records

- provenance records

- existing tests

- existing declarative configuration

- historical and prototype records

&nbsp;

Evidence is referenced.

&nbsp;

Existing records are NOT copied into a new competing registry where a reference

will suffice.

&nbsp;

&nbsp;

============================================================

3. ARCHITECTURE SUBJECTS FIRST, HOLONS SECOND

============================================================

&nbsp;

Do not begin by assuming every significant architectural concept is a Holon.

&nbsp;

All candidates first enter reconciliation as ArchitectureSubjects.

&nbsp;

ArchitectureSubject

{

  id

  name

&nbsp;

  currentClassification

&nbsp;

  possibleClassifications[]

&nbsp;

  evidence[]

&nbsp;

  standing

&nbsp;

  contradictions[]

&nbsp;

  unresolvedQuestions[]

}

&nbsp;

Possible classifications include:

&nbsp;

HOLON

CAPABILITY

SERVICE

POLICY

PROJECTION

IMPLEMENTATION

PROTOCOL

AGENT_CLASS

RESEARCH_PROGRAMME

PRODUCT

FEDERATION_HOST

DOMAIN_HUB

OPERATOR_TOOL

HISTORICAL_IDENTITY

PROTOTYPE

UNRESOLVED

&nbsp;

Only subjects with sufficient evidence are promoted into Holon records.

&nbsp;

Initial subjects include, but are not limited to:

&nbsp;

- Alice

- Atlas

- A1-A1

- Endless Technologies

- HTC

- HomeFlow

- Eyes / Chippy

- The Forge / World Weaver

- CropZero

- Alice Chess

- Software Hub

- Witness

- Diamond

- holons / companions

- Saint Nick

- Cosmos

- research programmes

- incubation systems

- historical systems

- prototypes

- specialised systems

- partner products

&nbsp;

The presence of a subject in this list does NOT assert that it is a Holon.

&nbsp;

&nbsp;

============================================================

4. ARCHITECTURAL DISCRIMINATOR

============================================================

&nbsp;

Reuse the existing Four Architectural Layers discriminator rather than

re-inventing it.

&nbsp;

For every significant concept ask:

&nbsp;

IS THIS:

&nbsp;

REALITY

POLICY

PROJECTION

IMPLEMENTATION

UNRESOLVED

&nbsp;

The current Four Architectural Layers record is treated according to its own

recorded standing.

&nbsp;

Do not silently promote incubating or provisional doctrine merely because it is

useful or widely referenced.

&nbsp;

REALITY:

Things that must be representable independently of interface or current

implementation.

&nbsp;

POLICY:

Rules governing reality, including capability, permissions, trust, authority,

governance and related constraints.

&nbsp;

PROJECTION:

Ways of observing or organising underlying Reality and Policy.

&nbsp;

IMPLEMENTATION:

Current technical choices such as routes, modules, frameworks, folders,

database mechanisms and deployment topology.

&nbsp;

UNRESOLVED:

Evidence is insufficient or contradictory.

&nbsp;

Prominence in the repository is never sufficient evidence of Reality.

&nbsp;

&nbsp;

============================================================

5. TYPED ABSENCE

============================================================

&nbsp;

Reuse the existing shared absence vocabulary.

&nbsp;

Do NOT introduce a second absence language.

&nbsp;

Import existing types where possible:

&nbsp;

AbsenceKind

Field<T>

&nbsp;

Existing absence kinds include:

&nbsp;

never-existed

cannot-locate

not-yet-declared

&nbsp;

Absence must never be represented by:

- blank strings

- undefined semantic meaning

- guessed defaults

&nbsp;

The following concepts are NOT absence kinds:

&nbsp;

deferred

unknown

candidate

provisional

&nbsp;

Those belong to standing / epistemic state.

&nbsp;

If reconciliation discovers that the existing absence vocabulary is

insufficient, record that as a contradiction or doctrine pressure.

&nbsp;

Do not extend it casually inside this module.

&nbsp;

&nbsp;

============================================================

6. HOLON GRAPH

============================================================

&nbsp;

A HolonRecord may only exist after an ArchitectureSubject has enough evidence to

be classified as a Holon.

&nbsp;

HolonRecord

{

  id

  name

&nbsp;

  identityRef

&nbsp;

  purpose

&nbsp;

  architecturalStanding:

    reality

    policy

    projection

    implementation

    unresolved

&nbsp;

  epistemicStanding:

    established

    provisional

    candidate

    deferred

    contradicted

    superseded

    unknown

&nbsp;

  boundary:

    inside[]

    outside[]

    unresolved[]

&nbsp;

  stewardshipRelations[]

&nbsp;

  provenanceRelations[]

&nbsp;

  legalAssetRelations[]

&nbsp;

  continuity:

    origin

    predecessors[]

    successors[]

    lineage[]

    continuityHorizon

&nbsp;

  truth:

    canonicalTruthOwner

    truthOwnerEvidence[]

&nbsp;

  relationships[]

&nbsp;

  capabilitiesOffered[]

  capabilitiesConsumed[]

  capabilitiesDelegated[]

&nbsp;

  embodiments[]

&nbsp;

  perspectives[]

&nbsp;

  provenanceRefs[]

&nbsp;

  contradictions[]

&nbsp;

  unresolvedQuestions[]

}

&nbsp;

Do not duplicate identity / parentage / founder / stewardship / legal ownership

semantics.

&nbsp;

Reuse or reference the existing identity ontology.

&nbsp;

The following distinctions remain explicit:

&nbsp;

identity != parentage

identity != founder

identity != stewardship

identity != legal ownership

&nbsp;

parentage != stewardship

stewardship != legal ownership

founding != ownership

hosting != ownership

repository ownership != identity ownership

&nbsp;

No relationship type may be inferred from another.

&nbsp;

&nbsp;

============================================================

7. RELATIONSHIPS

============================================================

&nbsp;

The graph must NOT require parentHubId as the universal organising relationship.

&nbsp;

Relationships may include:

&nbsp;

WHOLE_PART

PEER

CROSS_SCALE

&nbsp;

STEWARDS

DEPENDS_ON

OBSERVES

RELATES_TO

&nbsp;

OWNS_TRUTH_FOR

&nbsp;

FEDERATES_WITH

&nbsp;

EMBODIES

PROJECTS

&nbsp;

PROVIDES_CAPABILITY

CONSUMES_CAPABILITY

DELEGATES_CAPABILITY

&nbsp;

DERIVED_FROM

PRECEDES

SUCCEEDS

SUPERSEDES

CONTRADICTS

&nbsp;

Relationship

{

  id

&nbsp;

  from

  type

  to

&nbsp;

  standing

&nbsp;

  provenanceRefs[]

&nbsp;

  authorityGrant:

    none

    explicitAuthorityRef

&nbsp;

  validFrom

  validUntil

&nbsp;

  uncertainty[]

}

&nbsp;

INVARIANTS:

&nbsp;

A connection is a channel, not an authority grant.

&nbsp;

Visibility does not imply permission.

&nbsp;

Parentage does not imply ownership.

&nbsp;

Stewardship does not imply ownership.

&nbsp;

Hosting does not imply ownership.

&nbsp;

Proximity does not imply equivalence.

&nbsp;

Lineage does not imply identity.

&nbsp;

Implementation containment does not imply whole-part ontology.

&nbsp;

&nbsp;

============================================================

8. CAPABILITY GRAPH

============================================================

&nbsp;

Capabilities are first-class inspectable objects.

&nbsp;

Capability

{

  id

  name

&nbsp;

  ownerHolon

    OR

  stewardshipAbsence

&nbsp;

  purpose

&nbsp;

  verbs[]

&nbsp;

  inputs[]

  outputs[]

&nbsp;

  prerequisites[]

&nbsp;

  requiredPermissions[]

&nbsp;

  authorityClass:

    observational

    advisory

    propositional

    transactional

    delegated

    administrative

    unresolved

&nbsp;

  purposeEnvelope

&nbsp;

  timeEnvelope

&nbsp;

  jurisdictionEnvelope

&nbsp;

  consentRequirements[]

&nbsp;

  epistemicRequirements[]

&nbsp;

  provenanceRequirements[]

&nbsp;

  resourceRequirements[]

&nbsp;

  consequenceBoundary[]

&nbsp;

  offeredTo[]

&nbsp;

  consumedBy[]

&nbsp;

  embodiments[]

&nbsp;

  serviceExpressions[]

&nbsp;

  commercialStanding[]

&nbsp;

  evidence[]

&nbsp;

  contradictions[]

&nbsp;

  uncertainty[]

}

&nbsp;

Capabilities are discovered from evidence.

&nbsp;

They are not invented merely to create a complete-looking taxonomy.

&nbsp;

&nbsp;

============================================================

9. SERVICE EMBODIMENT MODEL

============================================================

&nbsp;

A Service is an authorised expression of a Capability.

&nbsp;

A Service is not synonymous with a Hub.

&nbsp;

ServiceExpression

{

  id

&nbsp;

  capabilityRef

&nbsp;

  providerHolon

&nbsp;

  consumerClass

&nbsp;

  purpose

&nbsp;

  scope

&nbsp;

  permissionEnvelope

&nbsp;

  timeEnvelope

&nbsp;

  jurisdiction

&nbsp;

  embodimentType:

    hub

    standalone_product

    nested_product

    api

    sdk

    protocol

    overlay

    integration

    semantic_surface

    human_service

    research_service

    educational_service

    media_service

    delegated_interface

    other

&nbsp;

  commercialModel:

    free

    bundled

    subscription

    usage_based

    licence

    implementation_fee

    transaction_fee

    enterprise_contract

    research_funding

    public_good

    unresolved

&nbsp;

  truthOwner

&nbsp;

  eventContracts[]

&nbsp;

  provenanceContract

&nbsp;

  authorityBoundary

&nbsp;

  health

&nbsp;

  releaseStanding

&nbsp;

  evidence[]

}

&nbsp;

Multiple ServiceExpressions may reference one Capability.

&nbsp;

Multiple embodiments must not create multiple canonical truths.

&nbsp;

&nbsp;

============================================================

10. FEDERATION REUSE

============================================================

&nbsp;

Do not build a second federation ontology.

&nbsp;

Reuse ProductFederationContract/v0 and the existing federation registry as

evidence and referenced topology.

&nbsp;

Existing federation concepts such as:

&nbsp;

- embodiment state

- edge state

- canonical truth owner

- capabilities offered

- capabilities consumed

- authority boundary

- provenance

- event handoff

- lineage

- uncertainty

&nbsp;

should be referenced or adapted, not duplicated unless reconciliation reveals a

genuine abstraction boundary.

&nbsp;

Existing federation invariant remains:

&nbsp;

ONE IDENTITY MAY HAVE MULTIPLE EMBODIMENTS.

&nbsp;

THOSE EMBODIMENTS DO NOT CREATE MULTIPLE TRUTHS.

&nbsp;

A FEDERATION EDGE DOES NOT GRANT AUTHORITY.

&nbsp;

&nbsp;

============================================================

11. RECONCILIATION LEDGER

============================================================

&nbsp;

Every consequential architectural claim receives a durable receipt.

&nbsp;

ReconciliationClaim

{

  id

&nbsp;

  statement

&nbsp;

  subjects[]

&nbsp;

  claimedLayer

&nbsp;

  standing:

    accepted

    provisional

    candidate

    contradicted

    deferred

    rejected

    superseded

    unresolved

&nbsp;

  evidenceFor[]

&nbsp;

  evidenceAgainst[]

&nbsp;

  contradictions[]

&nbsp;

  priorClaims[]

&nbsp;

  supersedes[]

&nbsp;

  mustNotBeSupersededBy[]

&nbsp;

  consequenceIfWrong

&nbsp;

  implementationAuthority:

    none

    inspection_only

    migration_allowed

    runtime_allowed

&nbsp;

  resolutionConditions[]

&nbsp;

  steward

&nbsp;

  timestamp

&nbsp;

  notes

}

&nbsp;

DEFAULT IMPLEMENTATION AUTHORITY:

&nbsp;

none

&nbsp;

or:

&nbsp;

inspection_only

&nbsp;

No claim may grant runtime authority merely because reconciliation judges it

architecturally persuasive.

&nbsp;

&nbsp;

============================================================

12. STARTING CLAIM: HUB-CENTRIC STRUCTURE

============================================================

&nbsp;

RC-HUB-001

&nbsp;

Statement:

&nbsp;

Current Hub-centred architecture and projections risk treating Hub as the

universal structural form for bounded identity.

&nbsp;

Evidence for:

&nbsp;

- HubCore is defined as the immutable constitutional unit belonging to each Hub.

- current recursive Hub projection derives:

  Core

  → Domains

  → Registries

  → Systems

  → Adjacent Hubs

- adjacent Hubs may appear as further generations of the same Core-centred

  projection.

&nbsp;

Evidence against universal interpretation:

&nbsp;

- whole-part Holonarchy

- cross-scale relationships

- standalone product identities

- federation architecture

- research programmes

- specialised systems

- platform-neutral technologies

- A1-A1 perspective model

- identities whose continuity does not align with Hub boundaries

&nbsp;

Standing:

&nbsp;

CONTRADICTED_AS_UNIVERSAL

OR

PROVISIONAL_PENDING_RECONCILIATION

&nbsp;

Do not overstate the current repository claim.

&nbsp;

The repository clearly contains a Hub-centred architecture.

&nbsp;

The reconciliation must determine whether Hub has accidentally become a

universal ontology rather than presuming that conclusion.

&nbsp;

Proposed resolution if evidence supports it:

&nbsp;

Retain Hub as a valid composite embodiment.

&nbsp;

Generalise the deeper bounded-identity model to a neutral HolonCore or equivalent.

&nbsp;

HubCore remains a valid specialisation.

&nbsp;

Implementation authority:

&nbsp;

NONE

&nbsp;

&nbsp;

============================================================

13. STARTING CLAIM: A1-A1

============================================================

&nbsp;

RC-A1A1-001

&nbsp;

Statement:

&nbsp;

A1-A1 remains an active, perspective-dependent entity-interface / agent-class

model.

&nbsp;

Standing:

&nbsp;

PROVISIONAL / PRESERVED

&nbsp;

Current classification:

&nbsp;

UNRESOLVED

&nbsp;

Possible classifications include:

&nbsp;

Reality

Policy

Projection

Agent class

other unresolved architecture type

&nbsp;

Evidence:

&nbsp;

PR8 lineage

A1-A1 Perspective Lock

related architecture records

&nbsp;

Must not be superseded by:

&nbsp;

repository topology

route layout

Hub naming

module layout

deployment topology

product topology

&nbsp;

This pass creates:

&nbsp;

NO A1-A1 runtime

NO A1-A1 schema

NO A1-A1 authority

NO A1-A1 capability merely by declaring the subject

&nbsp;

Resolution condition:

&nbsp;

Determine whether the model regenerates coherently from existing identities,

relationships, capability boundaries and perspective changes across macro and

micro scales.

&nbsp;

&nbsp;

============================================================

14. STARTING CONTRADICTION: PRIMITIVE SET

============================================================

&nbsp;

RC-PRIMITIVES-001

&nbsp;

Statement:

&nbsp;

Repository sources currently contain apparently incompatible claims regarding

the ratified Atlas primitive set.

&nbsp;

One architecture source identifies:

&nbsp;

event

registry

capability

provenance

relationship

time

place

intent

&nbsp;

Other architectural language references already-ratified concepts including:

&nbsp;

Identity

Provenance

Relationship

Event

Evidence

&nbsp;

Standing:

&nbsp;

CONTRADICTED

OR

REQUIRES_LINEAGE_RECONCILIATION

&nbsp;

Do NOT resolve this automatically.

&nbsp;

Investigate whether the difference represents:

&nbsp;

- separate generations of doctrine

- renamed concepts

- different abstraction levels

- primitive vs constitutional-layer language

- historical terminology drift

- superseded doctrine

- genuine architectural contradiction

&nbsp;

Implementation authority:

&nbsp;

NONE

&nbsp;

Required output:

&nbsp;

A lineage record showing when each primitive vocabulary appeared, what evidence

supports it, whether one supersedes another, and what remains unresolved.

&nbsp;

&nbsp;

============================================================

15. PROJECTION ENGINE

============================================================

&nbsp;

The observed graph may generate multiple projections.

&nbsp;

Examples:

&nbsp;

HUB TOPOLOGY

&nbsp;

ALICE / ATLAS / A1-A1 PERSPECTIVE

&nbsp;

COMMERCIAL CAPABILITY CATALOGUE

&nbsp;

PRODUCT FEDERATION

&nbsp;

ORGANISATIONAL RESPONSIBILITY

&nbsp;

PROVENANCE / CONTINUITY

&nbsp;

SPATIAL / SEMANTIC SURFACE

&nbsp;

SERVICE DELIVERY

&nbsp;

RESEARCH / INCUBATION

&nbsp;

AUTHORITY / PERMISSION

&nbsp;

ECONOMIC VALUE FLOW

&nbsp;

IMPLEMENTATION TOPOLOGY

&nbsp;

No projection is allowed to become the sole interpretation of the graph.

&nbsp;

Deleting a projection module must not delete:

&nbsp;

- identities

- relationships

- capabilities

- provenance

- truth ownership

- continuity

&nbsp;

&nbsp;

============================================================

16. ALICE / ATLAS / A1-A1 PERSPECTIVE TEST

============================================================

&nbsp;

Do not force Alice, Atlas and A1-A1 into a fixed software hierarchy.

&nbsp;

Treat the current model as a perspective hypothesis.

&nbsp;

For example:

&nbsp;

view(graph, observer = institutional_scale)

&nbsp;

may produce one geometry.

&nbsp;

view(graph, observer = individual_scale)

&nbsp;

may produce another.

&nbsp;

The underlying identities, relationships and truth ownership must remain

consistent.

&nbsp;

If both projections regenerate from the same underlying architecture, the model

gains evidence.

&nbsp;

If they require contradictory realities, record the contradiction.

&nbsp;

Do not force resolution merely because one diagram is visually cleaner.

&nbsp;

&nbsp;

============================================================

17. INITIAL SUBJECT POPULATION

============================================================

&nbsp;

File layout should separate candidates from confirmed Holons.

&nbsp;

Suggested structure:

&nbsp;

src/modules/holonarchy/

&nbsp;

  types.ts

&nbsp;

  subjects.ts

    all ArchitectureSubjects entering reconciliation

&nbsp;

  holons.ts

    subjects sufficiently evidenced as Holons only

&nbsp;

  relationships.ts

&nbsp;

  capabilities.ts

&nbsp;

  services.ts

&nbsp;

  discriminator.ts

&nbsp;

  ledger.ts

&nbsp;

  contradictions.ts

&nbsp;

  projections.ts

&nbsp;

  migration.ts

&nbsp;

  validators.ts

&nbsp;

  index.ts

&nbsp;

  DOCTRINE.md

&nbsp;

&nbsp;

Initial subjects may include:

&nbsp;

Alice

Atlas

A1-A1

Endless Technologies

HTC

HomeFlow

Eyes / Chippy

The Forge / World Weaver

CropZero

Alice Chess

Software Hub

Witness

Diamond

Companions

Saint Nick

Cosmos

research programmes

incubation systems

historical identities

prototype identities

specialisations

partner products

operator tools

&nbsp;

Every subject must answer:

&nbsp;

What evidence establishes that it exists architecturally?

&nbsp;

Is it:

- Holon

- capability

- projection

- policy

- product

- protocol

- service

- agent class

- research programme

- implementation

- unresolved?

&nbsp;

Does it own truth?

&nbsp;

Does it borrow truth?

&nbsp;

Does it have independent continuity?

&nbsp;

What relationships establish its boundary?

&nbsp;

What capabilities does it expose?

&nbsp;

What capabilities does it consume?

&nbsp;

Who stewards it?

&nbsp;

What cannot cross its boundary?

&nbsp;

What evidence supports each answer?

&nbsp;

&nbsp;

============================================================

18. CAPABILITY DISCOVERY PASS

============================================================

&nbsp;

Search existing evidence for capabilities such as:

&nbsp;

identity

registry

event handling

relationship modelling

evidence

provenance

continuity

permissions

authority

trust

audit

verification

observation

analysis

routing

search

comparison

calculation

creation

coordination

transaction

education

simulation

media transformation

semantic surfaces

document intake

AI mediation

interoperability

federation

workflow

research

incubation

governance

stewardship

spatial representation

commercial fulfilment

&nbsp;

This is a search seed, not a canonical list.

&nbsp;

Do not invent missing capabilities merely for symmetry.

&nbsp;

&nbsp;

============================================================

19. COMMERCIAL CAPABILITY PROJECTION

============================================================

&nbsp;

Commercial architecture is derived from capability architecture.

&nbsp;

For every commercially relevant Capability determine whether evidence supports

expression as:

&nbsp;

Hub

standalone product

nested product

API

SDK

protocol

overlay

integration

licensed technology

professional service

implementation service

research service

educational service

media service

recurring utility

transactional service

public-good service

&nbsp;

Do NOT create an offering merely because a capability exists.

&nbsp;

Commercial eligibility requires:

&nbsp;

- legitimate capability ownership

- evidence

- bounded authority

- defined embodiment

- appropriate permissions

- identifiable consumer value

- provenance requirements

- operational accountability

&nbsp;

Commercial projection must never define ontology backwards.

&nbsp;

&nbsp;

============================================================

20. CONTRADICTION QUEUE

============================================================

&nbsp;

Typed contradiction kinds include:

&nbsp;

DUPLICATED_TRUTH

&nbsp;

UNOWNED_TRUTH

&nbsp;

UNKNOWN_TRUTH_OWNER

&nbsp;

IMPLICIT_AUTHORITY

&nbsp;

CAPABILITY_WITHOUT_STEWARD

&nbsp;

SERVICE_WITHOUT_CAPABILITY

&nbsp;

PRODUCT_WITHOUT_IDENTITY

&nbsp;

IDENTITY_WITHOUT_CONTINUITY

&nbsp;

HUB_ASSUMED_AS_UNIVERSAL_PARENT

&nbsp;

IMPLEMENTATION_PRETENDING_TO_BE_DOCTRINE

&nbsp;

PROJECTION_PRETENDING_TO_BE_REALITY

&nbsp;

LOST_WHOLE_PART_RELATIONSHIP

&nbsp;

CROSS_SCALE_RELATIONSHIP_FORCED_INTO_TREE

&nbsp;

PERSPECTIVE_MODEL_FLATTENED

&nbsp;

COMMERCIAL_SURFACE_OWNS_SHADOW_REGISTRY

&nbsp;

CONNECTION_INTERPRETED_AS_PERMISSION

&nbsp;

UNKNOWN_ERASED_INSTEAD_OF_TYPED

&nbsp;

PROVENANCE_MISSING

&nbsp;

CONTRADICTORY_PROVENANCE

&nbsp;

LINEAGE_CONFUSED_WITH_IDENTITY

&nbsp;

EMBODIMENT_CONFUSED_WITH_TRUTH_OWNER

&nbsp;

DUPLICATED_ONTOLOGY_VOCABULARY

&nbsp;

INCOMPATIBLE_PRIMITIVE_SET

&nbsp;

Rank by:

&nbsp;

1. constitutional consequence

2. authority consequence

3. truth duplication risk

4. continuity loss risk

5. commercial consequence

6. implementation cost

&nbsp;

&nbsp;

============================================================

21. MIGRATION DAG

============================================================

&nbsp;

The Migration DAG is generated only after reconciliation exposes architectural

pressure.

&nbsp;

Each MigrationItem includes:

&nbsp;

id

&nbsp;

classification

&nbsp;

subjects[]

&nbsp;

whatChanges

&nbsp;

why

&nbsp;

evidence[]

&nbsp;

architecturalLayerAffected

&nbsp;

truthOwnerBefore

&nbsp;

truthOwnerAfter

&nbsp;

backwardsCompatibility

&nbsp;

dependencies[]

&nbsp;

runtimeRisk

&nbsp;

rollbackStrategy

&nbsp;

unresolvedQuestions[]

&nbsp;

implementationAuthority

&nbsp;

All migration items in v0.1 default to:

&nbsp;

inspection_only

&nbsp;

No migration executes during this pass.

&nbsp;

&nbsp;

============================================================

22. READ-ONLY INSPECTION SURFACE

============================================================

&nbsp;

A read-only route is explicitly permitted.

&nbsp;

Suggested route:

&nbsp;

src/routes/_app.more.architecture.reconciliation.tsx

&nbsp;

This route may render:

&nbsp;

Holons

Subjects

Capabilities

Services

Ledger

Contradictions

Projections

Migration

&nbsp;

It must:

&nbsp;

- perform no mutations

- perform no writes

- create no tables

- emit no events

- alter no permissions

- alter no registry state

- provide no administrative controls

&nbsp;

It is an inspection surface only.

&nbsp;

Its existence does not make any displayed claim canonical.

&nbsp;

&nbsp;

============================================================

23. INVARIANTS

============================================================

&nbsp;

Tests must enforce:

&nbsp;

- Every relationship carries standing and provenance.

&nbsp;

- authorityGrant defaults to none.

&nbsp;

- Connection never yields permission.

&nbsp;

- Every ServiceExpression references an existing Capability.

&nbsp;

- Every Capability references an owner Holon or explicitly typed stewardship

  absence.

&nbsp;

- Multiple embodiments of one identity resolve to exactly one canonical truth

  owner.

&nbsp;

- Existing typed absence vocabulary is reused.

&nbsp;

- No blank semantic absence.

&nbsp;

- No projection is the sole reading of underlying architecture.

&nbsp;

- Deleting projection code leaves underlying graph records intact.

&nbsp;

- Repository prominence cannot establish Reality.

&nbsp;

- Identity, parentage, founder, stewardship and legal ownership remain separate.

&nbsp;

- No cross-role inference is allowed.

&nbsp;

- Federation records are referenced rather than duplicated where possible.

&nbsp;

- A subject may remain unresolved indefinitely.

&nbsp;

- Uncertainty is preserved.

&nbsp;

- Contradictory provenance is preserved.

&nbsp;

- No architecture claim silently acquires runtime authority.

&nbsp;

- No migration proposal executes during this pass.

&nbsp;

&nbsp;

============================================================

24. EXPLICITLY OUT OF SCOPE

============================================================

&nbsp;

No changes to:

&nbsp;

HubCore

Genesis runtime

existing registries

database schemas

permission models

event systems

Cosmos runtime

product boundaries

federation runtime

existing Hub projection

&nbsp;

No new:

&nbsp;

tables

events

authority

permissions

canonical truth database

commercial offering

&nbsp;

No retirement of:

&nbsp;

Hub topology

Alice

Atlas

A1-A1

historical architectural models

&nbsp;

unless later reconciliation explicitly resolves them with evidence and authority.

&nbsp;

&nbsp;

============================================================

25. FIRST OUTPUTS

============================================================

&nbsp;

The pass should finish by producing:

&nbsp;

1. ObservedHolonCapabilityGraphSnapshot

&nbsp;

2. ArchitectureSubject classification report

&nbsp;

3. Capability Graph snapshot

&nbsp;

4. Service Embodiment snapshot

&nbsp;

5. Reconciliation Ledger

&nbsp;

6. Contradiction Queue

&nbsp;

7. Primitive-lineage reconciliation

&nbsp;

8. Commercial Capability Projection

&nbsp;

9. Proposed Migration DAG

&nbsp;

10. Unresolved Questions register

&nbsp;

&nbsp;

============================================================

26. CORE SAFETY RULE

============================================================

&nbsp;

The artefact observes architecture.

&nbsp;

It does not become architecture merely by observing it.

&nbsp;

Evidence may promote a claim.

&nbsp;

Code location may not.

&nbsp;

Historical prominence may not.

&nbsp;

Commercial usefulness may not.

&nbsp;

A clean diagram may not.

&nbsp;

Where evidence conflicts:

&nbsp;

PRESERVE THE CONFLICT.

&nbsp;

Where evidence is absent:

&nbsp;

USE TYPED ABSENCE.

&nbsp;

Where classification is uncertain:

&nbsp;

REMAIN UNRESOLVED.

&nbsp;

Where authority is absent:

&nbsp;

DO NOT INFER IT.

&nbsp;

Where implementation differs from doctrine:

&nbsp;

RECORD THE DIFFERENCE.

&nbsp;

Where an older architecture remains unresolved:

&nbsp;

DO NOT SILENTLY RETIRE IT.

&nbsp;

&nbsp;

============================================================

27. CORE COMPRESSION

============================================================

&nbsp;

Atlas is not merely a collection of Hubs.

&nbsp;

A Hub remains a valid and important architectural embodiment.

&nbsp;

It is not assumed to be the universal form of bounded identity.

&nbsp;

The wider architecture may contain Holons across multiple scales.

&nbsp;

Holons may provide and consume Capabilities.

&nbsp;

Capabilities may be expressed through Services.

&nbsp;

Services may appear through multiple embodiments.

&nbsp;

Those embodiments may include:

&nbsp;

Hubs

products

APIs

SDKs

protocols

overlays

integrations

human services

research services

educational services

media services

semantic surfaces

delegated interfaces

&nbsp;

Multiple embodiments do not imply multiple truths.

&nbsp;

Relationships do not imply authority.

&nbsp;

Parentage does not imply ownership.

&nbsp;

Stewardship does not imply ownership.

&nbsp;

Repository containment does not imply ontology.

&nbsp;

Alice, Atlas and A1-A1 remain available for perspective-based reconciliation

without being prematurely forced into fixed implementation roles.

&nbsp;

The purpose of this pass is not to redesign the system according to a new theory.

&nbsp;

The purpose is to reconstruct the architecture from evidence, expose where the

current build diverges from it, preserve unresolved history, and produce a safe,

inspectable migration proposal before any consequential implementation begins.

&nbsp;

END