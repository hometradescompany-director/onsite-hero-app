# Generalise the System Architect skill for Atlas

The `system-architect` skill in Atlas is currently a byte-identical copy of the HTC Hub original. It reasons in construction terms — a five-pillar spine, Property as first-class memory object, Apprenticeship/Guild competency models. Atlas is a domain-neutral constitutional orchestration layer, so the skill triggers on the wrong vocabulary and gives advice that doesn't match this repository.

## What changes

Rewrite `SKILL.md` in Atlas so the same architectural discipline is expressed in Atlas's own language, then re-apply it so it becomes the active skill.

Kept, unchanged in substance:
- Architecture before UI; backend integrity over visual completeness.
- Search-first duplicate detection before any code.
- The four ownership questions: what it owns, knows, emits, maintains.
- Decision order: extend, then generalise, then branch, then (last resort) new.
- Invariants: no duplicate storage, no parallel systems, events over snapshots, normalise relationships first, descriptive naming.
- Pressure test before shipping; raise tradeoffs plainly.

Translated to Atlas terms:
- **Spine** — replaced with the Registry Spine and the constitutional layers Atlas actually has (identity, events, evidence, relationships, stewardship) instead of Operations/Intelligence/Communication/Strategy/Steward.
- **Universal Registry Principle** — the "does it deserve a registry?" test replaces the "does it map to a pillar?" test. A registry owns identity, event history, provenance, relationships, and publishes to the event spine.
- **Property as first-class memory object** — generalised to: any entity with persistent identity is a living timeline, not a record. Property becomes an example, not a rule.
- **Apprenticeship / Guild** — removed as domain specifics; the underlying idea (competency and transmitted knowledge over tenure/attendance) is folded into a knowledge-preservation invariant.
- **Preserve the Path (C17)** — added: preserving only the successful state loses the information needed to explain it. Absence must be typed (never existed, deleted, superseded, corrupted, rejected, unknown), not silent.
- **Boundary discipline** — added: Atlas is the orchestration layer, not the product. Product-layer features (HomeFlow, CRM surfaces) don't belong here; deferred seeds stay deferred.
- **Description/trigger line** — rewritten so the skill surfaces on Atlas architecture work (registries, contracts, gateway, doctrine) rather than construction wording.

## Technical notes

- Edit `.agents/skills/system-architect/SKILL.md` and apply the draft so `.workspace/skills/` picks up the new version.
- No source code, migration, doctrine file, or test changes. `mem/` doctrine files are the source the rewrite draws from; they are read, not modified.
- HTC Hub is untouched — the snapshot is read-only.
