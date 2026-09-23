# Kyūbi no Cutscene — capability manifestation layer

**Standing:** seed / architecture brief

**Intent:** define a bounded manifestation, preview and simulation layer over Atlas capability bindings without creating a new capability ontology, implementation registry, execution engine or authority surface.

## Naming rationale

**Kyūbi** names multiplicity without duplicating truth: one underlying capability may have many context-specific manifestations, interfaces, adapters, providers or renderings.

**Cutscene** names the boundary: a manifestation may demonstrate, preview, simulate, explain or stage a capability without thereby granting runtime authority or claiming that execution occurred.

The name is structural, not evidentiary. It does not imply nine literal implementations, magical capability or autonomous agency.

## Governing chain

> **Ontology names it. Foundry makes it. Library knows it. Kyūbi manifests it. Runtime uses it.**

This extends, rather than replaces, the current Capability ↔ Implementation model.

- **Capability ontology** owns what can be done.
- **Skills Foundry** owns creation, testing, packaging and versioning of implementations/skills.
- **Library / Software Hub registry** owns implementation identity, provenance, compatibility, bindings and standing.
- **Kyūbi no Cutscene** owns bounded context-specific manifestations, previews, simulations and demonstrations.
- **Runtime** owns authorised execution of a selected implementation.

These responsibilities must remain separate.

## What Kyūbi owns

Kyūbi owns a **manifestation projection** over an existing capability/implementation binding.

A manifestation may answer:

- what this capability would look like in a requested environment;
- which implementation or adapter would be represented;
- what inputs/outputs, surfaces or affordances would be exposed;
- what constraints, permissions or dependencies would apply;
- what evidence supports the manifestation;
- whether the result is a preview, simulation, dry-run, demonstration or executable candidate.

Kyūbi does not own the underlying capability, implementation, permission grant, event truth or execution authority.

## Non-negotiable boundaries

1. **No second capability ontology.** Reuse the canonical Capability identity.
2. **No second implementation registry.** Reference Library / Software Hub identities and CapabilityImplementationBinding records.
3. **No silent authority.** A successful manifestation never means execution is authorised.
4. **No fake execution receipts.** Preview/simulation outputs must be explicitly labelled and cannot masquerade as runtime events.
5. **No truth duplication.** Manifestations reference canonical inputs and implementation identities rather than copying ownership.
6. **No promotion by visibility.** Being rendered in a Cutscene does not promote an experimental, unrealized, degraded or unresolved implementation.
7. **No provider lock-in.** The manifestation contract must remain provider/environment neutral.
8. **No ontology mutation from a preview.** Kyūbi may reveal a candidate or absence but cannot silently create a capability, implementation or binding.

## Working contract

A minimal `CapabilityManifestation/v1` should be able to represent:

- `manifestation_id`
- `capability_id`
- `binding_ref`
- `implementation_ref`
- `mode`: `preview | simulation | dry_run | demonstration | executable_candidate`
- requested `context` / environment constraints
- resolved compatibility
- standing at manifestation time
- required authority/capability references
- input/output surface description
- provenance/evidence references
- explicit `execution_occurred: false` for every non-runtime mode
- typed refusal/absence when a manifestation cannot be produced
- optional presentation metadata that does not affect truth or authority

If equivalent types already exist, extend or project them rather than introducing redundant enums or registries.

## Tail model

A **tail** is a presentation/manifestation branch of the same underlying capability, not a new truth owner.

Example conceptual branches might include:

- CLI manifestation
- UI manifestation
- API manifestation
- voice/TTS manifestation
- agent/tool manifestation
- provider-specific adapter manifestation
- constrained-device manifestation
- simulation-only manifestation
- future/unrealized manifestation

The number nine is naming lineage only. The architecture must support any cardinality, including zero, one or many manifestations.

## Polymorph relationship

Polymorph remains a recovery/test case for capability-to-implementation binding. Kyūbi must not invent Polymorph if authoritative implementation evidence remains absent.

If Polymorph is recovered later, Kyūbi may manifest it by reference. Until then, the correct output is typed absence/refusal, not fabricated behavior.

## Skills Foundry relationship

Skills Foundry creates and packages reusable implementations. Kyūbi consumes only canonical implementation/binding evidence made available through the Library/Software Hub boundary.

Kyūbi must not become a second Foundry, code generator or source-of-truth package store.

## Library relationship

The Library answers **what exists**.

Kyūbi answers **what this existing capability/implementation would become here**.

That distinction is the core reason Kyūbi is not simply the Library renamed.

## Runtime handoff

A Cutscene may yield an `executable_candidate`, but execution requires a separate runtime handoff that re-evaluates:

- identity and binding standing;
- compatibility;
- current authority/permission;
- consequence envelope;
- kill switches / revocation / stop state;
- budget or provider constraints where relevant;
- provenance freshness.

The handoff must be explicit and auditable. No preview result may bypass runtime checks.

## Event and provenance policy

Prefer no new event family for ordinary previews. If a manifestation is recorded, use existing evidence/provenance mechanisms where semantically correct.

Any recorded artifact must preserve its epistemic status, for example:

- observed
- simulated
- projected
- hypothetical
- candidate
- executed

A simulated or projected Cutscene must never be rewritten downstream as an executed event.

## First implementation target

The first implementation should remain deliberately small and pure:

1. inspect existing CapabilityImplementationBinding and Software Hub/Library types;
2. define or project the smallest `CapabilityManifestation/v1` contract;
3. implement pure manifestation resolution with no execution side effects;
4. support at least preview, simulation and executable-candidate modes;
5. produce explainable typed refusal/absence;
6. prove one capability can expose multiple manifestations while retaining one capability identity and one implementation identity;
7. demonstrate runtime handoff remains separate and authority-gated.

No database table is presumed. Prefer a projection/value object unless evidence proves persistent identity is required.

## Required invariants/tests

At minimum:

1. multiple manifestations do not duplicate capability identity;
2. multiple manifestations do not duplicate implementation truth;
3. non-runtime modes always report that execution did not occur;
4. manifestation success does not grant authority;
5. experimental/unrealized/degraded standing is preserved accurately;
6. incompatible contexts refuse with an explainable reason;
7. missing implementation evidence remains typed absence;
8. provenance survives manifestation projection;
9. runtime handoff rechecks current authority rather than trusting preview-time authority;
10. presentation metadata cannot alter capability, binding or authority semantics;
11. simulated/projected artifacts cannot be consumed as executed-event truth;
12. no second Foundry, capability registry or implementation registry appears.

## Explicit non-goals

- no live provider calls;
- no runtime execution engine;
- no automatic capability grants;
- no database/schema change in the seed;
- no UI requirement yet;
- no claim that Polymorph has been recovered;
- no literal nine-tail requirement;
- no magical or physics claim attached to the name.

## Architectural summary

Kyūbi no Cutscene is the **capability manifestation layer** between what the Library knows and what the Runtime may execute.

It lets Atlas answer:

> **“Show me what this capability becomes here, without pretending we have already done it.”**

That is its truth boundary.
