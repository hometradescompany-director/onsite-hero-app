---
name: Provenance Entry Template
description: Fixed shape for recording a major developmental transition during incubation — copy-paste block plus the rules for where it goes and when to skip it.
type: preference
---

# Provenance Entry Template

Companion to [Developmental Provenance](mem://protocols/developmental-provenance).
Use this shape whenever a **major transition** occurs. Do not open a parallel
changelog — paste the block where the decision already lives: the doctrine
article in `mem/`, the module `DOCTRINE.md`, or `.lovable/plan.md`.

## The block

```md
### <YYYY-MM-DD> — <short transition name>

- **Change:** <what is now true>
- **Replaces:** <what it supersedes, merges, splits or removes — or "nothing (new)">
- **Why:** <the reason in one or two sentences>
- **Evidence:** <what made this necessary — observation, contradiction, failed
  assumption, gate result — or `unobserved: <absence kind>`>
- **Status:** candidate | held | ratified | deferred | withdrawn
- **Consequence:** <what downstream work this unblocks or blocks — or "none known">
```

Optional lines, only when they apply:

```md
- **Gate:** removability | regeneration | rediscovery | universality | responsibility — passed/failed
- **Posture:** incubation ↔ operations, trigger fired/cleared
- **Reversal:** <how to undo — disable, never drop>
```

## Field rules

- **Change / Replaces** are the load-bearing pair. A transition that replaces
  nothing and removes no ambiguity is not a transition — do not record it.
- **Evidence** must never be fabricated. If the reason is not observed, declare
  the absence kind: `never_existed · not_locatable · deleted · superseded ·
  corrupted · rejected · provenance_lost · unknown`.
- **Status** uses the existing doctrine ladder; nothing enters `ratified`
  without surviving the Five-Gate Gauntlet.
- Terse over complete. One block, no narration, no progress reporting.

## When to use it

Use for: an abstraction replacing earlier abstractions; a rename, merge, split
or removal that changes what a term means; a candidate entering or leaving
doctrine; a gate passed or failed; a posture change; an invariant discovered or
an assumption falsified.

Do not use for: routine edits, styling, meaning-preserving refactors, per-turn
narration, or progress reports.

If writing the block would delay the change, make the change first and record
the transition immediately after.
