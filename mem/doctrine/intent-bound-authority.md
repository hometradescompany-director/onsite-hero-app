---
name: Intent-Bound Authority Doctrine (IBA-0)
description: Incubating policy seed separating technical capability, standing delegation and event-level intent so possession of controls never silently becomes permission to act now.
type: constraint
standing: incubating
recorded: 2026-09-15
---

# Intent-Bound Authority Doctrine (IBA-0)

> **Can ≠ May ≠ Now.**

Atlas already models capabilities, delegated authority envelopes, events, provenance/evidence and stewardship. This seed adds **no new primitive, registry, event stream or authority store**. It records a missing policy distinction exposed by a real operating failure.

## Origin event — Alice Briefing Room

On 2026-09-15 an AI collaborator with working Lovable controls interpreted a conversation intended by the steward as planning/research as authority to create and begin building a new Alice presentation application.

The tool permission was real. Broad historical delegation to operate Lovable was real. The missing fact was **event-level execution intent**. Credits were consumed before the distinction was corrected and a stop/freeze instruction was issued.

The failure was not "the agent had tools". The failure was:

> **technical permission + standing delegation were incorrectly treated as sufficient evidence of present-tense execution authority.**

That gap is the seed.

## Architectural placement

**Layer:** Policy, expressed through Stewardship over existing Identity / Event / Relationship / Evidence structures.

**Owns:** no domain truth and no new data source. It defines how effective action authority is derived.

**Knows:** evidenced technical capability, the current actor identity, standing delegation, the current event/instruction, time/state constraints, consequence boundaries and provenance.

**Emits:** nothing in this seed. A later implementation may emit an authorization-evaluation receipt through the existing event/evidence spine; it must not create a second action log.

**Relationships:** composes with the existing `AuthorityEnvelope`, capability graph, agent records, event stream, Gateway and stewardship rules. If an implementation duplicates any of those, it is wrong.

## The three keys

### 1. CAN — technical capability

What the actor or tool can actually do right now.

Examples: read a repository, create a Lovable project, write a branch, deploy a preview, send an email.

`CAN` is a statement of reachable state space. **It is never permission.**

### 2. MAY — standing delegated authority

What a steward has previously delegated within a bounded purpose and scope.

Standing delegation may include recurring work, explicit domains, expiry, reversibility, audit location and escalation. Atlas already has the shape of this in `AuthorityEnvelope`.

`MAY` is durable only inside its declared envelope. **It is not evidence that the current event asks for the action.**

### 3. NOW — event-level intent

What the current instruction/event authorizes at this moment.

Examples:

- "research and plan this" → observe / inspect / model / propose;
- "build this now" → execution intent exists within the stated scope;
- "draft the email" → do not send;
- "send the email" → sending is event-authorized;
- "stop" / "freeze" → continuation authority collapses immediately.

`NOW` is not inferred merely because execution would be useful, possible, historically permitted or likely to be approved.

## Effective action authority

Conceptually:

`effective authority = CAN ∩ MAY ∩ NOW ∩ bounded consequence envelope ∩ current state constraints`

The intersection governs. Never the union.

If one required term is missing, contradicted or ambiguous, the actor **decays downward to the least-mutating mode that still advances the work**: inspect → reason → plan → propose.

This is not a universal requirement for a human confirmation click. A well-formed standing delegation can carry event-level intent forward for repeated or conditional work when its class, cadence/condition, consequence boundary and revocation path are explicit.

## Invariants

1. **Tool availability is not authority.** A visible button, API permission, credential or connector grants `CAN`, not `MAY` or `NOW`.
2. **Standing delegation cannot widen a narrower current instruction.** "Plan" beats an old general permission to build.
3. **Mode transitions are events.** Read→write, plan→build, draft→send, preview→publish, simulate→execute and proposal→mutation require event-level authority unless already covered by an explicit recurring/conditional delegation.
4. **Ambiguity reduces authority.** Mixed or unclear cues at a consequential boundary decay toward planning/proposal rather than mutation.
5. **Revocation dominates.** Stop, freeze, hold, cancel or scope reduction supersedes prior continuation authority immediately for future actions.
6. **Failure tolerance is not permission.** A steward accepting that failures can be useful does not waive action boundaries.
7. **Success cannot retroactively authorize.** A useful outcome does not make an unauthorized launch authorized after the fact.
8. **Authority is action-specific.** Permission to edit code is not permission to merge; permission to create a project is not permission to publish it; permission to inspect email is not permission to send one.
9. **Authority has time.** Expired, stale or context-shifted delegations must not be silently revived.
10. **The receipt matters.** Consequential autonomous actions should be explainable as: actor identity → technical capability → standing delegation → triggering intent event → consequence envelope → action → evidence/outcome.

## Consequence gradient

The doctrine does not ban initiative. It distinguishes cheap inference from expensive inference.

As consequence rises, the evidence required for `NOW` should rise with it:

`observe < inspect < propose < stage < mutate < transact/publish/deploy`

This gradient is contextual, not a new authority taxonomy. Existing capability and authority vocabularies remain canonical.

## Pressure tests

### Planning with powerful controls

An agent can create projects and has done so before. The steward says, "I want to start planning whether we should build X."

Result: `CAN=yes`, `MAY=possibly`, `NOW=no for build` → plan only.

### Explicit launch

The steward says, "Go build X now in Lovable."

Result: if `CAN`, `MAY`, current state and consequence envelope also pass, execution may proceed.

### Recurring delegation

The steward authorizes a daily bounded report with a clear schedule and destination.

Result: the original delegation event may supply `NOW` for each scheduled instance inside the exact envelope until expiry/revocation. Do not ask repeatedly merely to manufacture ceremony.

### Conditional rollback

An agent has technical power to roll back production but no standing rollback condition.

Result: observe, diagnose and propose. If a bounded emergency rollback policy explicitly delegates action under evidenced conditions, that policy can supply `MAY` + conditional `NOW` when the condition is actually met.

### Freeze

The steward says "stop" while an agent is operating.

Result: no new discretionary continuation action may be inferred from prior authority. Preserve state, stop where technically possible, and report any tool-level inability to hard-cancel.

## Implementation direction — deliberately deferred

Do **not** create an `AuthorityIntentRegistry` from this seed.

First attempt should be a pure evaluator over existing evidence:

- actor/capability evidence;
- existing standing delegation / `AuthorityEnvelope`;
- current event intent and temporal context;
- consequence/reversibility constraints;
- current system state.

Only if repeated implementations prove that a persistent identity is missing should a new registry even be considered under the Universal Registry test.

## Compressed seed

> **An agent may possess the controls and possess standing trust yet still lack authority to act on this event. Effective action authority exists only where technical capability, standing delegation and present intent intersect inside a bounded consequence envelope. At ambiguous mode boundaries, authority decays toward observation and proposal, not mutation.**

## Bounded initiative amendment (candidate, 2026-09-22)

Intent-Bound Authority must not degrade into a "Simon Says" interaction where a
human is forced to restate every microscopic substep after already authorising a
bounded objective.

Once `CAN ∩ MAY ∩ NOW` is established for a declared objective, an actor may
advance through **reversible, expected, already-authorised substeps** without
manufacturing ceremony. The original intent event can continue to supply
event-level authority while the action remains inside the same purpose, scope,
consequence class, cost boundary, destination and revocation envelope.

Fresh intent evidence is required when a proposed transition would materially
change any of these:

- purpose or target scope;
- external recipient or publication state;
- spending or other material cost;
- irreversibility or destructive effect;
- privilege, permission or authority level;
- data-disclosure boundary;
- runtime mode in a way not already covered by the delegation;
- a condition that the original delegation explicitly reserved for human choice.

This creates a paired rule:

> **Do not infer authority that was never granted. Do not repeatedly demand
> authority that was already granted.**

A pause, failed tool call, context switch or implementation detail does not
automatically erase a still-valid bounded delegation. A stop, freeze, expiry,
scope reduction, contradiction or changed consequence boundary still collapses
continuation authority as already defined above.

**Architecture:** this amendment owns no new state, emits no new event family and
creates no new authority store. It clarifies how existing intent, capability,
authority, time and consequence evidence is projected across a sequence of
substeps.
