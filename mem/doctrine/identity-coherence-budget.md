---
name: Identity Coherence Budget (C11 candidate, implemented as pure Policy)
description: Policy-layer rule that identity scope is bounded by measurable trust × attention. Delegation preserves coherence; extension consumes it. Implemented as a pure evaluator in src/modules/identity-coherence — no schema, no events.
type: feature
---

# C11 — Identity Coherence Budget

Held as **Policy candidate**. Implemented as a pure function so it can be
called from anywhere (agent spawn logic, scope-extension checks, future
Threshold Observer) without committing to storage.

## Rule

Coherence budget = trust × attention, spent against (scope × heterogeneity).
Extension is preferred when headroom exists; delegation is preferred when
projected load exceeds capacity; hold when signal is thin or load sits in
the fragile band.

## Dependencies

- Downstream of **C3 trust-as-measured**. Until C3 ratifies, callers pass
  provisional trust; unknowns collapse confidence and bias toward `hold`.
- Adjacent to **Salience** (attention input, under ratification).
- Adjacent to **C6 agent lifecycle** — delegation is how new agents spawn.

## What exists

- `src/modules/identity-coherence/DOCTRINE.md`
- `src/modules/identity-coherence/types.ts`
- `src/modules/identity-coherence/lib/evaluate.ts` — `evaluateCoherenceBudget()`
- `src/modules/identity-coherence/index.ts`

## What does NOT exist (and should not, yet)

- No table, no migration, no RLS.
- No event names, no Steward emissions.
- No console route, no UI.
- No auto-decision — callers act on the recommendation; nothing mutates on its own.

## Gauntlet standing

- Removability: weak pass — without it, overextension fails silently.
- Regeneration: passes — reconstructible from Capability + Salience + C3 trust.
- Universality: passes — applies to humans, agents, roles, registries.
- Irreducible Responsibility: passes as Policy, not as new Reality primitive.
