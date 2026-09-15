# P2 Witnessed Transition Envelope — implementation brief

**Baseline:** `main@6b8f903188d55e159da7203028791eb76ea7ed17`

**Lane intent:** reconcile existing Event + Relationship + Provenance + Witness + Heartbeat mechanisms around one transport-neutral witnessed-transition contract. This branch launches in parallel with Interaction Capture because the observer and the observed transition are mutually illuminating. They are still separate architectural realities and must not collapse into one subsystem.

## Existing architecture found before implementation

- `src/witness/*` is already a real tamper-evident field observation package with append-only hash chain, signing identity, artifact derivation, storage contracts and typed absence.
- `system_events` is the canonical event spine for Atlas state-change history.
- `src/modules/relationships/*` is the canonical polymorphic relationship substrate.
- `src/modules/auditability/lib/heartbeat.ts` derives liveness from observed pulses and owns no second clock/store.
- `src/atlas/candidate-ladder.ts` and genesis/incubation machinery already describe event → relationship → candidate identity/registry emergence.
- `docs/integration/event-relational-twin-engine-reconciliation-2026-09-13.md` explicitly says the recovered twin-engine model is **incubation only**, with no runtime promotion, new table, event stream, registry or migration without explicit Operations override.

## System Architect gate

### What does it own?

No new source of truth. It owns a versioned contract for describing an attributable transition and its recoverable witness envelope across existing Atlas primitives.

### What does it know?

Only transition identity, source/actor, affected identities, event/source time, observation time where available, predecessor/prior-state references, content/source receipts, evidence/provenance, authority standing, typed absence/uncertainty, relationships, outcome/consequence refs and recovery routes.

### What events does it emit?

None merely for existing. Any runtime integration must extend/reuse the canonical event spine. A second event stream is forbidden.

### What relationships does it maintain?

No new graph. It reuses the existing relationship substrate. If event-to-event or event-to-external-source links are unsupported by current APIs, generalise the existing relationship contract rather than creating a side graph.

## Critical boundary

This PR is authorized to implement **contract, adapters, projections, validation, tests and falsification tooling** needed to prove the envelope against existing mechanisms. It is **not** authorized to create a new runtime mutation store, table, registry or parallel event stream.

If a database migration appears necessary, stop and justify why the same outcome cannot be achieved through existing events/relationships/provenance/Witness surfaces. Leave runtime promotion for cross-PR reconciliation unless a pre-existing table can be safely extended without violating incubation doctrine.

## Recovered invariant under test

> No consequential mutation without a witnessed event; no compression without recovery; no registry without continuity; no continuity without attributable events and relationships.

Treat this as a candidate invariant to falsify, not dogma. The implementation must make counterexamples observable.

## Required first implementation

1. **Versioned transition envelope type.** Create the smallest transport-neutral contract reusing existing Atlas types where possible. At minimum it should support:
   - envelope/version id;
   - transition/event id;
   - source system + source receipt/reference;
   - actor/emitter standing;
   - affected identity refs;
   - occurred/source time + observed/known time fields where already supported;
   - predecessor/prior-state/content digest refs when available;
   - relationship refs / relation candidates;
   - evidence/provenance refs;
   - authority/permission standing for consequential mutations;
   - typed absence + uncertainty;
   - outcome/consequence refs;
   - exact recovery route to the full source representation.
2. **Adapters, not duplicates.** Add pure adapters for at least:
   - existing `system_events` row → witnessed-transition envelope;
   - existing Witness entry/bundle → envelope evidence refs;
   - Git commit/blob/tree receipt → envelope source/provenance refs without copying Git content.
3. **Validation.** Validate that consequential transitions cannot silently claim provenance they do not have. Missing source receipt/digest/actor/relationship should become explicit typed absence/uncertainty, not fabricated values.
4. **Read-only orphan projection.** Build a read-only function that can compare a bounded set of materialized mutations/receipts against witnessed envelopes and classify orphaned transitions. No new storage.
5. **Relationship generalisation study.** If event-to-event relations are blocked by entity-centric APIs, implement only the minimal compatible type/API generalisation that preserves current entity callers. No second graph.
6. **Heartbeat integration proof.** Demonstrate, in tests or read-only projection, how heartbeat can derive degraded/unobserved integrity when a consequential transition lacks a corresponding attributable witness, without creating a new liveness store.
7. **Raw-event genesis projection.** Prototype read-only clustering/projection from attributable events into candidate continuity signals that can feed existing candidate-ladder/incubation logic. It must not auto-create registries.
8. **Compression/recovery falsification.** Add tests proving that a compact envelope can reference/recover source content rather than duplicate it. If exact recovery cannot be demonstrated for a source type, standing must be typed unavailable/unsupported.

## Required tests

- same source mutation maps deterministically/idempotently;
- source content is referenced by stable identity/digest, not copied wholesale;
- missing source receipt remains typed missing/unknown;
- changing/deleting/reordering Witness chain material remains detectable by existing Witness verification;
- event-to-event relationships, if enabled, do not break existing entity relationship semantics;
- orphaned materialized mutation is surfaced as orphaned/degraded, not silently healthy;
- no envelope becomes a second canonical event store;
- raw-event clustering can suggest a candidate but cannot create a registry;
- compression preserves a demonstrable recovery route;
- concurrent/multi-source events are not forced into one fake linear predecessor chain;
- no new database table/event stream/registry is introduced in this first pass;
- typecheck and focused Witness/relationship/heartbeat/candidate-ladder tests pass.

## Scope exclusions

- No Customer Identity Reconciliation changes.
- No Interaction Capture/Twilio implementation beyond accepting its future outputs through the envelope contract.
- No Temporal Contract redesign.
- No Capability Binding changes.
- No second Git branch containing a duplicate Atlas tree as a 'twin'.
- No universal auto-registry creation.
- No benchmark claims about compression ratio that are not measured.
- No provider allocation/storage strategy.

## Review output expected

Leave the PR open. Report exact existing mechanisms reused, contract shape, adapters implemented, any relationship generalisation, falsification results, tests, typed absences, whether runtime promotion is still blocked by incubation, and any cross-PR dependency discovered with Interaction Capture.
