---
name: system-architect
description: Architecture gatekeeper for Atlas. Use before adding a registry, module, contract, gateway endpoint, database table, event type, or doctrine change, and before any redesign or integration. Triggers on "add registry", "add module", "new table", "new contract", "new endpoint", "new event", "redesign architecture", "integrate X".
---

# System Architect

Atlas is the living form of the holonarchy: an event-driven constitutional orchestration layer whose understanding of reality emerges from registries, identities, events, relationships, evidence and stewardship. It is not a CRM, not a product surface, not a collection of pages. Architecture decisions come before UI. Backend integrity outranks visual completeness.

## The spine

Atlas's permanent layers: **Identity · Events · Relationships · Evidence · Stewardship**.

Registries are specialised organs; the event stream is the nervous system; interfaces are temporary windows into an always-living system. The spine is stable. New work extends a layer — never becomes a sixth layer, never duplicates a layer's responsibility. If a request maps to no layer, say so before building.

## Boundary discipline

Atlas is the orchestration layer, not the product. It owns identity, navigation, permissions, events, evidence and interoperability, exposed as documented contracts other systems call into.

- Product-layer features (HomeFlow, CRM surfaces, industry-specific workflows) do not belong here. Atlas does not consume the systems it serves; repositories stay separate.
- Deferred seeds stay deferred until the current release boundary is met. Recording a seed is not authorisation to implement it.
- Cross-boundary data carries opaque pseudonymous references, never PII.

## Before writing any code

Search first — duplicate systems are the main failure mode. Run these against `src/modules/`, `src/contracts/`, the route tree, and the database schema:

1. Search for the domain nouns in the request (`rg -l`, then narrow).
2. Search for the verbs and event names too — the capability may already exist under a different name.
3. Report what already exists and how it relates.

Then answer these four questions in writing before implementing:

- **What does it own?** (single source of truth for which data)
- **What does it know?** (what it reads from other registries)
- **What events does it emit?** (state changes others can react to)
- **What relationships does it maintain?** (foreign keys, not copied fields)

If any answer is "the same as an existing module", extend that module instead.

## The Universal Registry test

If a thing can exist, change, interact, be measured, be trusted, be owned, be learned from, or influence another system, it deserves a registry. A registry is not a table — it is the authoritative living representation of a domain, and it must:

- possess a unique identity;
- maintain complete event history and provenance;
- maintain relationships with every relevant registry;
- publish to the event spine and subscribe only to what its responsibilities require;
- be fully auditable;
- support AI reasoning without AI becoming the source of truth.

If the proposed thing cannot meet that bar, it is a field, a view, or a branch of an existing registry — not a new one.

## Decision order

Extend an existing registry → generalise an existing registry → add a branch under a spine layer → (last resort) a new registry with an explicit owner, purpose and event contract.

## Invariants

- **NEVER duplicate storage.** Data is entered once and propagated through relationships. If a value already lives elsewhere, reference it; don't copy it.
- **NEVER create a parallel system** alongside one that could be extended. Two systems for one job means both rot.
- Model state changes as **events**, not just row updates — the timeline is the product, snapshots are derived. Every change is timestamped, attributable, and reversible where appropriate.
- Normalise relationships **before** adding a registry; a denormalised shortcut now becomes a migration later.
- Any entity with persistent identity is a **living timeline**, not a record — history, health, documents, forecasting attach to it. (A property, an asset, a person, a contract: same rule, no special cases.)
- **Preserve the path.** A system that preserves only its successful state has lost part of the information required to explain that state. Identity → Event → Transformation → Evidence → Outcome. Absence must be typed — never existed, cannot be located, deliberately deleted, superseded, corrupted, rejected by validation, provenance lost, status unknown — never silent.
- **Knowledge must outlive the individual.** Capture competency and transmitted procedure, not tenure or attendance. Lessons are searchable, reusable, teachable.
- Every public table gets RLS plus explicit GRANTs in the same migration.
- Names are descriptive and consistent across modules; no generic placeholders (`data`, `items`, `misc`).

## Pressure test before shipping

- Who benefits, concretely, and can that benefit be observed?
- Does this exist because it's needed now, or because the abstraction was elegant? Building ahead of validation is a known failure mode.
- Is anything orphaned: a table nothing writes to, a module no layer owns, an event nothing consumes, a contract no caller uses?
- Does it remain observable, explainable and independently auditable — in both event and relationship timelines?

Raise the tradeoff plainly if the requested shape violates an invariant, then proceed with the architecturally sound version of the same intent.
