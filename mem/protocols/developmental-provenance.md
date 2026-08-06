---
name: Developmental Provenance during Incubation
description: Capture enough evidence of major transitions during incubation that the developmental history can be reconstructed after compilation — without letting documentation slow development.
type: preference
---

# Developmental Provenance during Incubation

## The rule

During incubation, preserve sufficient evidence that the developmental history
can be reconstructed after compilation. Capture major transitions, not
exhaustive logs. Documentation must never interfere with development.

**Why:** compilation compresses. Once a doctrine, module or abstraction has been
merged, renamed, split or removed, the reasoning that produced it is the part
most easily lost — and the part most needed later to judge whether the result
was inevitable or accidental. Evidence of the path is what makes incubation
reviewable rather than remembered.

## What counts as a major transition

- An abstraction replacing one or more earlier abstractions.
- A rename, merge, split or removal that changes what a term means.
- A candidate entering or leaving doctrine; a gate passed or failed.
- A posture change (incubation ↔ operations) or a trigger firing/clearing.
- An invariant discovered, or an assumption falsified by reality.

Not transitions: routine edits, styling, refactors that preserve meaning,
per-turn narration, progress reports.

## How to apply

1. Record the transition where the decision already lives — the doctrine article
   in `mem/`, the module `DOCTRINE.md`, or `.lovable/plan.md`. Never open a
   parallel changelog system.
2. One short entry per transition: what changed, what it replaced, why.
   Terse over complete.
3. No new tables, routes or modules for provenance capture. Documentation is a
   by-product of the work, never a work item that blocks it.
4. If capturing the evidence would delay the change, make the change and record
   the transition immediately after.
