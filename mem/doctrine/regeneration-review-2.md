---
name: Incubation Review #2 — Regeneration Test
description: Constitutional validation. Attempts to regenerate every previously demoted concept from the eight surviving primitives. Verdict and single failure recorded.
type: feature
---

# Incubation Review #2 — Regeneration Test

Surviving primitives assumed correct:
**Event · Registry · Capability · Provenance · Relationship · Time · Place · Intent.**

For each demoted concept: does it regenerate from these primitives alone?

## Regenerations (successful)

| Concept | Layer | Regeneration path |
|---|---|---|
| Console | Projection | Live query over Events + Registries filtered by observer Capability + Intent |
| Domain | Policy | Bounded Capability scope over a set of Registries |
| Module | Implementation | Code artifact reading/writing Registries via Capabilities |
| Mount | Implementation | Relationship(module ↔ console) with attributes |
| Property | Reality | Registry(kind=property) with strong Place binding |
| Job | Reality | Registry entry bound to Intent, Place, Time; lifecycle by Events |
| Quote | Reality | Registry entry, earlier lifecycle state of same Intent thread |
| Invoice | Reality | Registry entry representing a financial claim derived from Events |
| Project | Projection | Relationship-aggregation over Jobs; optionally a Registry entry |
| AI Memory | Projection | Reconstructed from Events filtered by AI-actor Intent + Capability (resolves Open Contradiction #3 toward Projection) |
| Version History | Projection | Events for a Registry entry ordered by Time |
| Backups | Implementation | Time-scoped materialised snapshot of Registries + Event log |
| Reports | Projection | Events/Registries filtered by Capability, Time, Intent |
| Dashboard | Projection | Live Report |
| Timeline | Projection | Events ordered by Time, scoped by Relationship or Place |
| entity-core | Implementation | Reusable code over Registry primitives |
| Attachment | Reality | Registry(kind=artifact) + Relationship + Provenance |
| Note | Reality | Registry(kind=note) + Relationship + Provenance + author Intent |
| Document | Reality | Registry(kind=document) + Provenance + Relationships |
| Reputation | Projection | Events attributed to an actor, weighted by Provenance and Time |
| Trust | Policy | Derived from Capability validity + Provenance confidence + Event history |

Every concept above regenerates without introducing a new primitive.

### Contradictions collapsed by regeneration

- **Domain vs Console (Open #1):** both regenerate independently from different
  primitive combinations (Capability-scope vs observer-Projection). They are
  distinct. Keep both.
- **Engagement lifecycle (Open #2):** Job / Quote / Invoice / Project each
  regenerate as separate Registry entries linked by Relationship + shared
  Intent thread. Doctrine supports keeping them separate.
- **AI Memory (Open #3):** regenerates cleanly only as Projection, not as
  authoritative storage. Contradiction resolves toward Projection.

## Regeneration failure

**Attention** (Open Contradiction #4) — cannot be regenerated.

- Not Event: attention is continuous and ephemeral, not a discrete state change.
- Not Intent: Intent persists across time; Attention is the *active
  allocation* of cognitive resource *right now*.
- Not Capability: describes what an actor *may* do, not what they *are
  currently attending to*.
- Not Relationship: too static; attention flickers on sub-second scales and
  leaves no durable edge.
- Not Provenance / Time / Place: none carry the notion of live focus.

A live, ephemeral binding between an Actor and a Registry entry — with no
durable persistence requirement — has no home in the current primitive set.

Attention is what tells the system:
- which Console to promote for a human right now,
- which Events an AI agent is currently reasoning over,
- where to allocate compute, notification, and rendering resources.

Without it, "Consoles are alive" degrades into "Consoles refresh on interval,"
and AI residency has no mechanism beyond static Capability grants.

## Verdict

**Doctrine incomplete.**

One regeneration failure: **Attention**.

The failure is not a mistake in the compression pass — it is the exact
negative-space item flagged in Open Contradiction #4 and now confirmed by
the regeneration test. Attention is a candidate ninth primitive.

Do not promote it this turn. Next Incubation Review must test whether
Attention behaves as a primitive across multiple domains (human focus, AI
reasoning allocation, hardware sensor prioritisation) before it enters
doctrine. If it does, the primitive set becomes nine. If a simpler
formulation emerges (e.g. Attention = short-lived Capability + Intent
binding with a decay function), Attention stays demoted and the doctrine
adds a decay/temporal qualifier to existing primitives instead.

Intent remains provisionally primitive; regeneration did not stress it
enough to confirm or refute. Attention should be tested first because its
failure is unambiguous.
