---
name: system-architect
description: Architecture gatekeeper for HTC Hub. Use before adding a module, building a feature, creating database tables, designing a workflow, or redesigning architecture. Triggers on "add module", "build feature", "new table", "new workflow", "redesign architecture", "integrate X".
---

# System Architect

HTC Hub is a Procedural Operating System (PoS) for residential construction and maintenance: event-driven, relationship-aware, knowledge-preserving. Architecture decisions come before UI. Backend integrity outranks visual completeness.

## The spine

Permanent pillars: **Operations (write) · Intelligence (read) · Communication · Strategy · Steward**.

The spine is stable. New work is a branch off a pillar, never a sixth pillar and never a duplicate of a pillar's responsibility. If a request doesn't map to a pillar, say so before building.

## Before writing any code

Search first — duplicate systems are the main failure mode. Run these against the codebase and the database schema:

1. Search modules/routes/tables for the domain nouns in the request (`rg -l`, then narrow).
2. Search for the verbs/events too — the capability may exist under a different name.
3. Report what already exists and how it relates.

Then answer these four questions in writing before implementing:

- **What does it own?** (single source of truth for which data)
- **What does it know?** (what it reads from other modules)
- **What events does it emit?** (state changes other modules can react to)
- **What relationships does it maintain?** (foreign keys, not copied fields)

If any answer is "the same as an existing module", extend that module instead.

## Decision order

Extend an existing module → generalize an existing module → add a branch under a pillar → (last resort) new module with an explicit owner and purpose.

## Invariants

- **NEVER duplicate storage.** Data is entered once and propagated through relationships. If a value already lives in another table, reference it; don't copy it.
- **NEVER create a parallel system** alongside one that could be extended. Two systems for one job means both rot.
- Model state changes as **events**, not just row updates — the timeline is the product, snapshots are derived.
- Normalize relationships **before** adding a module; a denormalized shortcut taken now becomes a migration later.
- **Property is a first-class memory object** — a living timeline (history, health, maintenance, documents, forecasting), not an address string. Anything property-related attaches to that timeline.
- Apprenticeship and Guild data models competency and transmitted knowledge, not time served or attendance.
- Names are descriptive and consistent across modules; no generic placeholders (`data`, `items`, `misc`).

## Pressure test before shipping

- Who benefits, concretely — a job, an apprentice, a property, cashflow?
- Does this exist because it's needed now, or because the abstraction was elegant? Building ahead of validation is a known failure mode.
- Is anything orphaned: a table nothing writes to, a module no pillar owns, an event nothing consumes?

Raise the tradeoff plainly if the requested shape violates an invariant, then proceed with the architecturally sound version of the same intent.
