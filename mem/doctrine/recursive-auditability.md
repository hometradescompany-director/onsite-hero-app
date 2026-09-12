---
name: Recursive Auditability
description: Ratified doctrine (Compilation — Release 1) — every level of Atlas carries the same two timelines (events and relationships); the spiral reads inward to origin and outward to consequence
type: feature
---

# C17 — Recursive Auditability

**Standing: ratified** at Compilation — Release 1 (2026-08-09). Passed the
Five-Gate Gauntlet; the gate results are recorded in
mem://doctrine/compilation-release-1. Carries the Preserve the Path
clarification (absence declares a kind) as part of the article.

## Compressed claim

Every independent level of Atlas — from a single event, through entities,
registries, modules, consoles and domains, to steward identities and Atlas
itself — carries the same two timelines: what happened to it (events) and what
it is bound to (relationships). Auditability is not a property of the top level
inherited downward; it is the same structure repeating at every scale.

## Relationship to existing doctrine

The nearest existing article is **Fractal Sovereignty (C12)**
(`mem/doctrine/fractal-sovereignty.md`), which states that every identity
reproduces the same internal shape at every nesting level, with authority — not
shape — varying by level. C12 governs *authority allocation*. This candidate
governs *auditability* and its representation. They are the same recurrence
observed from two directions; neither replaces the other.

## The spiral rule

```text
inward spiral   →  origin, provenance, inherited constraints
outward spiral  →  consequence, emitted effects, downstream obligations
```

Every level supports both arms. Only the emphasis changes with scale: at large
scale (Atlas, domain, steward) the inward arm dominates — where this came from.
At small scale (event, entity) the outward arm dominates — where this is
expected to go. As above, so below.

## Obligations

1. Any body Atlas can name must be able to answer the same audit shape:
   identity, event timeline, edge timeline, origin, consequence, provenance.
2. A body that cannot answer a field must return an explicit **unobserved**
   standing with a reason *and an absence kind* (never_existed, not_locatable,
   deleted, superseded, corrupted, rejected, provenance_lost, unknown).
   Fabricating an empty set is a representation violation; so is collapsing
   distinct kinds of absence into one empty meaning. See
   mem://doctrine/preserve-the-path.
3. Audit must be reachable **independently** — without traversing the parent.
4. No new storage. The contract composes `system_events`,
   `entity_relationships` and `registry_provenance` only. No duplicate truth.
5. The visual body (the glowing core with spiral arms) is a *projection*, never
   a source. Arms, ring dots and core brightness must each map to an observed
   fact; decorative arms are forbidden.
6. Each returned fact must explicitly declare its observability state:
   **observed, inferred, expected, or unobserved** — carried alongside
   provenance and confidence on every origin, consequence, relationship and
   timeline fact. Visual treatment may reflect that state, but must never
   collapse those categories, and the projection layer must never
   reverse-engineer epistemic status from missing fields or source names.

## Implementation

- Contract: `src/modules/auditability/` (`types.ts`, `contract.ts`,
  `lib/body.server.ts`, `lib/body.functions.ts`).
- Projection: `src/components/atlas/SpiralCore.tsx` and
  `src/components/atlas/spiral-geometry.ts`.
- Mounted at the universal registry level on the Horizon hero, and reusable at
  any lower level with that body's own payload.

## Historical name clarification

The earlier label **Heartbeat V4** is a structural mnemonic for the four-chamber recognition pattern through which a generated pulse was identified as a heartbeat. It is not semantic versioning, must not be normalised to `v4.0`, and must not be auto-incremented. The executable successor is the universal heartbeat liveness ladder defined in this article. See `mem://doctrine/heartbeat-v4`.
