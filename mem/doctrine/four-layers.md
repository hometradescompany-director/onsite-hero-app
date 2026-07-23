---
name: Four Architectural Layers
description: Reality / Policy / Projection / Implementation — the primary discriminator for whether a concept belongs in doctrine.
type: feature
---

# Four Architectural Layers (v0.1 — incubating)

Every concept in HTC Hub belongs to exactly one layer. Layer determines
whether it can enter doctrine and how it may change.

## The layers

1. **Reality** — things that exist whether or not anyone is looking.
   - Registry, Event, Relationship.
   - Constitutional. Removing one reduces the system's ability to model reality.

2. **Policy** — rules governing reality.
   - Capability, Trust, Governance, Permissions.
   - Doctrinal but revisable. Rules can change; the thing they govern cannot.

3. **Projection** — ways of observing reality.
   - Console, Timeline, Dashboard, Report, Version History, AI Context.
   - NOT doctrine. Projections are derived views. Multiple valid projections
     may coexist. A projection can be deleted without losing reality.

4. **Implementation** — current technical choices.
   - Routes, Modules, Mounts, React, folder structure, UI layouts.
   - Disposable. Chosen for today's constraints; replaceable tomorrow.

## The layer question (required at every Incubation Review)

For every abstraction, ask:

> «Is this Reality, Policy, Projection, or Implementation?»

If the answer isn't confident, the abstraction isn't mature enough for doctrine.

## The projection question (required for anything already in doctrine)

> «Does this exist independently of an observer, or is it merely one way
> of observing underlying reality?»

If the latter, demote it out of doctrine into Projection.

## The regeneration test (required before deleting a concept)

> «Can the surviving primitives naturally regenerate the deleted one?»

- Yes → the deletion was correct; the concept was a projection.
- No → we deleted something fundamental; restore it.

## Constitutional standard

A concept enters doctrine only if removing it makes the architecture
fundamentally incapable of explaining reality. "Useful" is not sufficient.
