# Event-Relational Twin Engine — Reconciliation Receipt

**Date:** 2026-09-13  
**Standing:** architecture reconciliation / incubation only  
**Authority:** documentation and inspection only; no runtime promotion

## Trigger

A continuity correction reconnected several Atlas mechanisms that had been implemented as separate lines: event spine, relationship graph, registry incubation, recursive auditability/heartbeat, semantic compression and cryptographic/provenance witnessing.

The recovered architectural claim is stronger than any one of those pieces:

> Atlas was intended to preserve a human/materialized form and a second, significantly smaller witnessed event-relational form. Every meaningful mutation of the first form should produce an attributable event in the second; relationships between events preserve continuity; repeated/related continuity can nucleate candidate identities and registries; semantic compression reduces representation without deleting source events or breaking reconstruction.

This receipt does **not** assert that a historical file literally named `main2`, `twin engine` or an equivalent survives in the repository. The exact originating conversation is currently not locatable from the available history. The present claim is therefore a user-supplied continuity correction strongly corroborated by the surviving architecture below.

## Repository evidence

### 1. Event spine

`src/modules/registry/KERNEL.md` establishes:

- every meaningful state change is an event;
- events are append-only and immutable;
- retries are idempotent;
- events may be emitted locally and reconciled later;
- materialized state is a view over event continuity;
- AI context is rebuilt from events rather than stored as a blob.

`src/modules/registry/manifest.ts` names `system_event` as the nervous system: "every meaningful state change lands here."

### 2. Relationship substrate

`src/modules/relationships/DOCTRINE.md` establishes relationships as a universal primitive before bespoke columns/tables. `EntityKind` is structurally open (`string`), so the graph shape itself does not forbid event-to-event edges.

The current runtime relationship API, however, was authored around canonical runtime entities and UUIDs. Event-to-event continuity is therefore structurally possible but not yet a declared universal contract.

### 3. Bottom-up registry incubation survived

`src/atlas/candidate-ladder.ts` is decisive. A candidate identity moves through:

**observe → record → relate → model → challenge → refine → steward → expand**

The recording phase explicitly requires:

- tracing events already being emitted about the identity under another prefix;
- a **misfiled-event register**;
- a **first relationship map**;
- provenance on every claim;
- only later, after modelling and challenge, birthing a first live registry.

This preserves the principle that a registry may be the stabilized living representation of continuity discovered in events/relationships, rather than a container that must always be declared before the continuity exists.

### 4. The present genesis implementation is narrower than that doctrine

`src/atlas/genesis.ts` currently discovers candidates from declared hub cores, registries and their relationships. It projects outward from known structures.

That works for known-domain discovery, but it does **not** yet provide a generic entry path where arbitrary incoming events from old, new or unexpected sources can cluster relationally and nucleate a candidate identity before a known hub points at it.

This is the first major implementation gap identified by this reconciliation.

### 5. Recursive auditability is already the repeating twin shape

C17 (`mem/doctrine/recursive-auditability.md`) is ratified. Every independent level of Atlas carries the same two timelines:

- what happened to it: **events**;
- what it is bound to: **relationships**.

Every body must answer identity, events, edges, origin, consequence and provenance. No new storage is authorized; the shape composes existing event, relationship and provenance sources.

This is exactly the topology required for a compact relational witness form to repeat at event, entity, registry, module, console, domain, steward and Atlas scale.

### 6. Heartbeat derives liveness from events, not a parallel truth store

`src/modules/auditability/lib/heartbeat.ts` derives universal liveness from the newest observed pulse. It owns no clock or storage. A level without a justified interval reports unobserved rather than inventing health.

The later `atlas-heartbeat` skill preserves the same rule across memory handoffs: it explicitly refuses a second event stream or liveness store and asks Memory Witness to receipt meaningful transitions.

This supplies a natural integrity check for the twin form: if a consequential mutation occurs in the materialized/human form and no attributable witnessed transition appears, the handoff is orphaned rather than silently treated as healthy.

### 7. Compression is already constitutional, not merely linguistic

Several surviving lines independently preserve this:

- Incubation Protocol classifies rename/merge/split/remove/discover-invariant work as **compression, not expansion**.
- Salience frames Reality → Salience → Projection and explicitly calls Salience the compression algorithm between enormous truth and a finite working set.
- C14 defines Compression as "reduce representation while preserving essential meaning" and forbids conflating it with fragmentation, transformation, renewal or regeneration.
- Semantic Gravity later implements the same responsibility as replacing repeated representation with stable relational coordinates while preserving exact recovery paths.

Therefore the word-focused C10 Semantic Compression candidate is a specialised example, not the complete compression architecture.

### 8. The cryptographic / provenance half also exists, but separately

Two descendants are especially relevant:

**Witness**
- append-only hash chain;
- each entry names its predecessor hash;
- content changes, deletion or reorder break verification;
- derivatives carry independent hashes and provenance.

**Git cohesion layer**
- identified the absence of change-set-level provenance;
- linked Git events, doctrine and implementation through sidecar records;
- migration inventory stores immutable Git blob identities;
- explicitly described its purpose as a "compression envelope connecting seed → accretion → review → present state."

The cohesion audit itself concluded that Atlas's problem was not missing concepts but missing connection between them and Git history.

These mechanisms corroborate the second-engine concept but are not yet universal Atlas mutation witnessing.

## Current architecture: six descendants, no unified invariant

The repository currently contains these separately:

1. **event spine** — state-change history;
2. **relationship graph** — polymorphic semantic edges;
3. **candidate ladder / genesis** — identity and registry emergence;
4. **recursive auditability + heartbeat** — repeated event/relationship shape and liveness;
5. **Semantic Gravity / Salience / compression operations** — reduced working representation with recoverability;
6. **Witness + cohesion provenance** — hash identity, tamper evidence, source receipts and Git-to-doctrine linkage.

The reconciliation is the assertion that these are not six independent features. They are six views of one continuity cycle that was only partially assembled.

## Recovered twin-engine model

### Engine A — materialized / human-operable form

Examples:

- source tree and executable code;
- registries and materialized database rows;
- products, routes and user-facing projections;
- cloud configuration and deployed embodiments;
- human-readable doctrine and plans.

This is the form humans and software actively work on.

### Engine B — witnessed event-relational form

Engine B does **not** duplicate Engine A byte-for-byte.

A transition should preserve only the smallest recoverable continuity envelope, which may include:

- event identity;
- event/source time and observation time;
- actor / emitter / source system;
- content/artifact digest(s) when content identity matters;
- predecessor or prior-state references;
- relationships to affected identities and other events;
- transformation kind;
- provenance/evidence references;
- permission / authority standing where consequential;
- typed absence and uncertainty;
- semantic coordinates sufficient to reconstruct why the event belongs with other events;
- outcome/consequence references;
- exact recovery route to the full source representation.

Repeated descriptions may collapse around relational coordinates. Historical source events may not.

## "Main two" clarified

A literal second Git branch containing duplicate repository contents would violate Atlas's no-duplicate-truth rule and would be an unnecessarily expensive implementation.

The architectural intent can be preserved more faithfully as a **content-addressed witness graph / sidecar** over the human-operable source.

For Git-governed source, Git already supplies immutable content identities (commit/tree/blob hashes). The twin engine should reference those identities, not copy their contents.

For non-Git mutations, equivalent provider-native or Atlas-generated evidence is needed: deployment digest, migration blob, configuration snapshot digest, Lovable edit ID, PR/commit identity, cloud operation receipt, connector event or other attributable source reference.

The phrase **main two** is therefore retained here as historical/user vocabulary for the second engine, not as a decision that Git branch topology must literally contain `main2`.

## Event → Relationship → Registry genesis

The corrected interpretation is:

1. an event arrives from any attributable source;
2. the event remains immutable history;
3. Atlas observes relationships to prior events/identities;
4. repeated or consequential relational continuity becomes a pattern;
5. a candidate identity may nucleate;
6. Incubation records and challenges that identity;
7. only after evidence and stewardship does a registry become the living representation of that continuity;
8. future events emit under the correct identity rather than remaining misfiled.

Not every event creates a registry. The first event can be the first witnessed piece of a continuity that *later earns* registry identity.

This interpretation reconciles the user's correction with the surviving candidate ladder and avoids registry inflation.

## Important distinction: event chains are not forced into a literal alternating list

The cohesion baseline already warns against flattening history into a rigid `Event → Relationship → Event → Relationship` alternation.

Atlas should preserve:

- an event timeline;
- a relationship timeline;
- relationships that are created, deepened, contradicted, superseded or evidenced by events;
- event-to-event relations when they are meaningful;
- multi-stream convergence and divergence.

A relationship is a first-class edge with continuity of its own, not merely a separator token between events.

## Current runtime gaps

### Gap A — raw event-field genesis

Candidate discovery starts from known hubs/cores/registries rather than from the whole attributable event field.

### Gap B — universal mutation witnessing

`system_events` currently stores id, name, pillar, actor, cell kind/id, payload, time and dedup key. It does not carry a universal content digest, predecessor hash, source receipt or event-relationship contract.

### Gap C — hash chain is scoped to Witness

Witness already has the needed append-only predecessor-hash pattern but it is a separate evidence capability, not the canonical wrapper around every Atlas mutation.

### Gap D — relationship engine is runtime-entity-centred

Its types are polymorphic, but its API and doctrine assume canonical database UUID records. Event-to-event and external-source-event relationships are not yet promoted as universal usage.

### Gap E — Git cohesion is meaningful-change-level, not event-complete

The cohesion layer intentionally avoids one sidecar record per commit. That was a reasonable local optimisation, but it does not satisfy the stronger recovered claim that **every material mutation has a witnessed twin event**, even when several low-level mutation receipts later compress into one semantic cohesion record.

### Gap F — Semantic Gravity is context-scoped

It already implements recoverable relational compression for working context, but does not currently define a universal on-ingest compression/indexing path for all Atlas events.

## The architecture movement this implies

Do **not** build six new systems. Reconcile the existing ones around a single invariant:

> **No consequential mutation without a witnessed event; no compression without recovery; no registry without continuity; no continuity without attributable events and relationships.**

Likely future implementation direction, subject to an explicit Operations override and a separate implementation plan:

1. define a versioned, transport-neutral mutation/witness envelope reusing existing event, relationship, provenance, typed-absence and Witness digest concepts;
2. ingest Git and other source-system mutations as attributable events without copying source content;
3. permit event-to-event / event-to-identity relationships through the existing relationship substrate or a compatible projection, not a parallel graph;
4. add a read-only raw-event genesis projection that detects recurring relational continuity and feeds the existing candidate ladder;
5. let Semantic Gravity compress **representations of that field**, while raw source events and exact receipts remain recoverable;
6. derive heartbeat/liveness from witnessed transitions and surface orphaned Engine-A mutations as explicit integrity failures;
7. distribute storage by content/evidence policy later; provider location is an embodiment concern, not an identity/truth concern.

## Distributed storage consequence

The architecture is naturally multi-provider.

Because Engine B is identity/provenance/event/relationship based rather than location based, bodies can be stored or replicated across different providers so long as:

- content identity remains stable;
- source/provenance is preserved;
- authoritative ownership is explicit;
- absence is typed;
- reconstruction can follow receipts across provider boundaries;
- a provider outage changes observability/liveness, not historical identity.

This means future storage economics do not require changing the constitutional model. No allocation percentages or provider contracts are established here.

## Compression claim: what is established and what is not

**Strongly supported by repository evidence:**

- Atlas intentionally reduces representation without deleting event history;
- semantic coordinates and recoverability are already explicit in Semantic Gravity;
- event/relationship continuity repeats at every scale;
- incubation treats structural compression as legitimate architecture work;
- current architecture contains content/hash/provenance mechanisms capable of supporting a compact witness form.

**Not yet established:**

- a measured storage or token compression ratio for the full Atlas platform;
- that the compact graph is always smaller than every source representation;
- that semantic compression can be performed automatically without unacceptable inference risk in every domain;
- that one hash-chain topology is sufficient for concurrent multi-source event streams;
- that every external provider can expose the evidence needed for complete witnessing.

The recovered architecture explains **how** Atlas could earn the compression capability repeatedly described. It does not retroactively claim benchmarked compression that has not been measured.

## System Architect gate

### What does this reconciliation own?

Nothing new. It defines a cross-cutting invariant over existing Atlas layers. Source systems retain their own truth; Atlas retains events, relationships, evidence and stewardship responsibilities.

### What does it know?

Only attributable transition facts, relationships, source receipts and derived semantic coordinates. It does not require copying every source byte into Atlas.

### What events does it emit?

None from this document. A future implementation should reuse/extend the canonical event spine rather than introduce a second runtime event stream.

### What relationships does it maintain?

No new primitive. The existing relationship substrate should remain canonical; future work may need to generalise its admissible subjects and contract.

## Incubation verdict

This reconciliation triggers active Incubation:

- a recovered abstraction unifies several older mechanisms;
- current implementation only partially expresses it;
- multiple implementation paths remain plausible;
- a runtime build now would risk creating parallel Witness/event/relationship systems.

Permitted now: reconcile, rename, generalise, discover invariants, map migration risk and design falsification tests.

Forbidden without explicit Operations override: new runtime module, new table, new event stream, new registry or migration.

## Five-Gate posture

### Removability

Removing the twin invariant leaves the repository exactly in its present split state: compression, event continuity, genesis and cryptographic witnessing can evolve independently and silently contradict one another. Strong evidence that the invariant is load-bearing at Policy level, but not sufficient alone for ratification.

### Regeneration

Strong. Event spine, candidate ladder, Recursive Auditability, Heartbeat, Salience, C14, Semantic Gravity, Memory Witness, Witness and Git Cohesion each rediscovered part of the same shape independently.

### Independent Rediscovery

Strong *inside Atlas itself*. No external research is required for this pass. The pattern repeatedly regenerated across separate build eras and tools.

### Universality

Promising across code, runtime entities, cloud integrations, AI memory, product federation and future physical/sensor sources. Must still be tested against low-value/high-volume events to avoid pathological provenance overhead.

### Irreducible Responsibility

Candidate responsibility: maintain a recoverable witnessed relation between materialized state and the event-relational continuity from which its present meaning can be explained.

Whether this deserves a named Policy doctrine, or is fully reducible to Event + Relationship + Provenance + Identity + existing auditability obligations, remains unresolved.

## Developmental provenance

**2026-09-13 — major reconciliation captured.**

- Trigger: user correction that early Atlas compression, event tethering, registry formation and twin hash-sidecar concepts were one architecture whose implementation lineage crossed several builder contexts.
- Historical source conversation: searched with no adequate exact match in the currently retrievable history; absence is `not_locatable`, not `never_existed`.
- Repository corroboration: strong and multi-lineage.
- Current action: document/reconcile only. No runtime code or schema changed.
- Reversal condition: if future event replay / reconstruction experiments show that the second form cannot materially reduce representation, preserve recoverability, or improve mutation provenance without duplicating truth, the twin-engine framing should be demoted while retaining the individual proven mechanisms.
