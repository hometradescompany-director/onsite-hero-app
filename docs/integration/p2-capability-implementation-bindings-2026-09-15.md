# P2 Capability ↔ Implementation Bindings — implementation brief

**Baseline:** `main@6b8f903188d55e159da7203028791eb76ea7ed17`

**Lane intent:** independent architectural implementation lane. Keep this PR open while other non-clashing lanes proceed. Do not merge temporal-contract or identity-reconciliation work into this branch.

## System Architect gate

### What does it own?

The explicit binding between an Atlas **Capability** (what can be done) and one or more concrete **Implementations/Adapters** (how it is done), including compatibility/provenance and current standing.

It does **not** own a second capability ontology, a second absence language, a new runtime, or a second Skills Foundry.

### What does it know?

- Ratified `Capability` primitive in `src/atlas/core.ts`.
- Holonarchy capability model in `src/modules/holonarchy/types.ts` and related doctrine.
- Existing Gateway capability grants, which are permission grants for external callers and are **not** the general capability ontology.
- Existing Software Hub / software ontology typed absence and provenance types.
- Installed `.agents/skills/*` copies whose own text says source of truth remains Skills Foundry.
- Existing implementation/service/embodiment concepts and reconciliation artifacts.

### What events does it emit?

No new event family by default. If a binding changes standing or becomes ratified and an existing audit/provenance event fits, reuse it. Do not invent an event stream merely to make this lane look complete.

### What relationships does it maintain?

Capability → Implementation binding, plus references to provenance, compatibility, embodiment/service expressions, and current standing. Relationships must reference canonical identities rather than copy implementation payloads.

## Governing model

> **Ontology names it. Foundry makes it. Library knows it. Runtime uses it.**

Interpretation:

- **Capability ontology**: what can be done.
- **Skills Foundry**: where implementations/skills are created, tested, versioned, packaged.
- **Library / Software Hub registry**: what implementations exist, identity, provenance, compatibility, binding, standing.
- **Runtime**: executes an implementation when authorised and available.

Do not collapse these four responsibilities.

## Critical constraints

1. Reuse the existing `Capability` primitive/model. No `Superpower` registry.
2. Gateway capabilities remain external permission grants, not the universal capability ontology.
3. Reuse the existing typed-absence language from Software Hub. Do not create a parallel absence enum.
4. The named `Polymorph` adapter is currently a **typed absence: cannot locate in current Atlas repo** unless this branch finds authoritative evidence. Do not invent its implementation from memory.
5. Skills Foundry canonical runtime/project identity is currently unresolved in Atlas. Installed `.agents/skills/*` copies are evidence that a Foundry source-of-truth relationship exists, not proof of a canonical Atlas registry identity.
6. This lane should resolve the **binding construct**, not prematurely build the whole Foundry.
7. No duplicate implementation storage. Bind to canonical software/service/implementation identities already present where possible.
8. Standing must be explicit and separate from absence.

## Search-before-build checklist

Search current `main` across `src/modules`, contracts, routes, doctrine, migrations for:

- `Capability`, `capabilitiesOffered`, `capabilitiesConsumed`, `capabilitiesDelegated`
- `Embodiment`, `serviceExpressions`, `implementation`, `adapter`, `skill`
- `software registry`, `Software Hub`, `Library`
- `Skills Foundry`, `Foundry`
- `Polymorph`, `polymorph`, `polymorphic`
- `compatibility`, `version`, `provenance`, `standing`, `availability`
- existing tables/types that could own implementation identity and bindings

Report what already exists before implementing. If an existing module owns the same truth, extend it.

## Required first implementation

### 1. CapabilityImplementationBinding contract

Add or extend the smallest canonical type/contract surface to represent a binding between:

- `capability_id`
- `implementation_ref` (canonical software/service/adapter identity, not copied implementation source)
- `standing`
- `compatibility` / applicability constraints
- provenance/evidence references
- optional version/contract information
- authority or permission requirements only by reference to existing policy/capability structures

Prefer a projection/branch of existing Software Hub / Holonarchy machinery over a new registry unless the Universal Registry test is clearly met and no existing owner fits.

### 2. Standing model

Use an explicit standing model, separate from typed absence. Working set may include:

- `available`
- `experimental`
- `degraded`
- `unavailable`
- `unrealized`
- `prohibited`
- `authority_required`
- `unknown`

If the repo already has a semantically equivalent standing type, reuse/generalise it instead of creating another enum.

A conceptual capability such as `matter.phase` may legitimately exist with standing `unrealized`; that is not an implementation failure and not an absence of the capability itself.

### 3. Binding resolution

Provide pure/testable resolution that can answer:

- what implementations are bound to a capability;
- which are compatible with a requested environment/context;
- current standing;
- why an implementation cannot be selected, using existing typed absence/refusal language where applicable;
- provenance for the binding decision.

Do not execute implementations in this lane. Runtime selection may return a candidate/refusal projection only.

### 4. Skills Foundry identity reconciliation

Inspect existing evidence for Skills Foundry.

Outcome must be one of:

- bind to an existing canonical Atlas identity if authoritative evidence already exists;
- extend an existing software/service identity if that is the correct owner;
- otherwise record/return an explicit unresolved/typed absence and leave the binding surface capable of accepting the Foundry identity later.

Do **not** create a whole new Foundry registry simply because installed skill copies mention it.

### 5. Polymorph recovery path

Search thoroughly for the named `Polymorph` adapter and close variants. If found, bind it with provenance. If not found, preserve `cannot_locate` / equivalent typed absence and add no fictional implementation.

The first implementation should make Polymorph the test case for recovery, not a reason to fabricate a subsystem.

## Required tests

At minimum:

1. a capability can bind to multiple implementations without duplicating capability identity;
2. bindings preserve canonical implementation refs rather than copying implementation payloads;
3. standing is distinct from typed absence;
4. `unrealized` capability remains a valid capability with no executable implementation;
5. incompatible implementation is refused with an explainable reason;
6. unavailable/degraded standing is surfaced without deleting the binding;
7. provenance/evidence survives projection;
8. Gateway permission capability is not mistaken for the general capability ontology;
9. unresolved Skills Foundry identity stays explicitly unresolved rather than auto-created;
10. missing Polymorph remains typed absence if not found;
11. no second absence enum/language is introduced;
12. focused tests + typecheck pass.

## Scope exclusions

- No temporal contract work.
- No customer identity reconciliation.
- No Campaign 1 Interaction Session/Twilio/Field Witness build.
- No Witnessed Transition Envelope runtime promotion.
- No new Skills Foundry runtime/project unless canonical evidence already exists.
- No execution engine.
- No UI redesign.

## Review output expected

Leave this PR open after the first implementation and report:

- exact existing owners/modules reused;
- exact files/migrations changed;
- whether a new persistent table/registry was necessary, and why;
- Skills Foundry identity standing;
- Polymorph standing;
- tests/typecheck;
- conflicts or dependencies with other open architecture PRs;
- whether this PR can merge independently or should wait for another lane.
