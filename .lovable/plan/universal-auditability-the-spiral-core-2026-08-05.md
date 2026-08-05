# Universal Auditability — the Spiral Core

## Doctrine check first

Searching the doctrine memory found no ratified "as above, so below" article. The closest existing statement is **Fractal Sovereignty (C12)** (`mem/doctrine/fractal-sovereignty.md`), which says every identity reproduces the same internal shape — Identity → Doctrine → Firmware → Memory → Events → Continuity → State — at every nesting level, with authority (not shape) varying by level. That is the same recurrence you are describing, but C12 is about *authority allocation* and is explicitly **held, not ratified**.

So this is a **new candidate**, not a re-statement. It will be recorded as such rather than silently treated as settled doctrine.

## The candidate: Recursive Auditability (working title)

Compressed claim:

> Every independent level of Atlas — from a single event to a steward identity to Atlas itself — carries the same two timelines: what happened to it (events) and what it is bound to (relationships). Auditability is not a feature of the top level inherited downward; it is the same structure repeating at every scale. The spiral reads *inward toward origin* at large scale and *outward toward consequence* at small scale.

This must pass the Five-Gate Gauntlet before it enters doctrine. Written as an incubating candidate in `mem/doctrine/`, and added to the memory index as held, in the same voice as the existing candidates.

## What gets built

### 1. A universal auditability contract (no new storage)

A small module that, given any `(kind, id)` — event, registry, module, console, domain, steward identity, or Atlas itself — returns a single shape:

```text
AuditableBody {
  identity      who/what this is, at what level
  eventTimeline what has happened to it (system_events)
  edgeTimeline  what it is bound to, and since when (entity_relationships)
  origin        what it descends from (inward spiral)
  consequence   what it is expected to feed (outward spiral)
  provenance    source + confidence per fact
}
```

No new tables. It composes `system_events`, `entity_relationships`, and `registry_provenance`, which already exist. Levels that cannot yet answer a field return an explicit *unobserved* rather than a fabricated value — consistent with "representation must declare its boundaries".

### 2. The Spiral Core visual

A single reusable component — a glowing core with spiral arms — parameterised by level and by the auditability payload above. Not decoration: every arm is a real timeline entry, every ring is a real relationship, brightness is real observed liveness (the same luminosity ladder Cosmos already uses).

Reading rule, applied consistently:

```text
inward spiral   →  origin, provenance, inherited constraints
outward spiral  →  consequence, emitted effects, downstream obligations

Every level supports both directions. The active lens determines which
direction is visually emphasised.
```

Placement:
- **Horizon hero** (`src/routes/index.tsx`) — Atlas at the universal registry level, ambient, self-auditing, slowly rotating. Public and honest: no fabricated business data, only the shape and its declared standing.
- **Cosmos / Atlas map** — the same component replaces or wraps the current node glyph, so descending a level changes scale, not metaphor.
- **Any auditable body** — event detail, registry detail, steward identity — mounts the same component with its own payload.

### 3. Independent audit, at every level

An "Audit this body" affordance on the Spiral Core opens the existing `AuditTrailDrawer` pattern, now driven by the universal contract so it works identically for an event, a registry, or Atlas. Independent means: reachable without going through the parent, and showing provenance, not just rows.

## Order of work

1. Record the candidate in doctrine + memory index (held, gauntlet posture stated).
2. Build the auditability contract module + its unobserved-safe reads.
3. Build the Spiral Core component with the two-direction spiral rule.
4. Mount it on the Horizon hero at the Atlas level.
5. Reuse it on Cosmos nodes and on the audit drawer.

## Technical notes

- Reads compose existing sources only — `system_events`, `entity_relationships`, `registry_provenance`, and the registry manifest. No migration, no duplicate truth.
- The component is pure SVG + CSS, animation respecting `prefers-reduced-motion`, tokens only (no hardcoded colours).
- The hero variant must render without auth and without a database round-trip, so the public page stays fast and cannot leak data.
- Cosmos keeps owning geometry; the Spiral Core owns the body glyph. Cosmos still owns no data.
