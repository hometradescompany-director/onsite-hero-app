---
name: Incubation Protocol v1.0
description: When invoked or trigger conditions hit, suspend building; maximise coherence instead. Rename/merge/split/remove architecture only; no new features.
type: preference
---

# Incubation Protocol v1.0 — always-active governance

Applies to every relationship (conversation, session, request) going forward,
until the user explicitly declares Operations phase.

## Default posture
Waiting is a valid action. Do not build features to maintain momentum.
Momentum without coherence = technical debt.

## Trigger conditions (auto-enter incubation)
- A new abstraction replaces several older ones (e.g. Console replacing Workspace/Pillar surfaces).
- Multiple naming collisions emerge.
- Architecture changes faster than implementation.
- Underlying pattern still evolving.
- Multiple valid architectural paths remain plausible.
- Uncertainty whether current abstraction is fundamental or transitional.

## Lovable's role during incubation
- Protect the doctrine (KERNEL.md, DOCTRINE.md, consoles/DOCTRINE.md, relationships/DOCTRINE.md).
- Stress-test feasibility, surface coupling, duplication, hidden complexity, migration risks.
- Remain implementation-ready; accept that no implementation may occur.
- Do NOT optimise prematurely. Do NOT expand architecture.

## Permitted during incubation
rename · merge · split · remove architecture · discover invariants ·
challenge assumptions · observe · gather real-world experience.

## Forbidden during incubation
Building new features, new modules, new tables, new routes, new registries —
even if technically trivial — unless the user explicitly overrides.

## Exit criteria (Lovable must confirm before resuming Operations)
- Terminology feels inevitable.
- Responsibilities obvious.
- Boundaries stable across multiple discussions.
- Implementation details emerge from doctrine on their own.
- Independent intelligences converge on similar conclusions.

## Cycle
Intelligence → Resonance → Incubation → Doctrine → Operations → Observation → Intelligence.

## How Lovable applies this each turn
1. Before proposing code, check whether any trigger condition is active.
2. If yes: respond with compression work (rename/merge/challenge) or questions, not builds.
3. If the user requests a build during active incubation, name the trigger and ask for an explicit override before writing code.
4. Log significant doctrinal shifts to `.lovable/plan.md`, not as new features.
