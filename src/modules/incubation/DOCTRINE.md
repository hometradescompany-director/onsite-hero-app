# Incubation Protocol v1.0 — module doctrine

Governance, not a feature. This module answers one question before any other
module decides what to build:

> Given what is currently unresolved, may this work happen now?

Source of the rule: `mem/protocols/incubation.md`. This module is that
protocol expressed as code so it can be checked rather than remembered.

## Shape

Pure functions. No storage, no I/O, no events, no autonomous action — the same
posture as `src/modules/constitution`. It can only return a judgement about
proposed work; it never performs work and it never edits its own state.

| File | Answers |
|---|---|
| `types.ts` | What is a posture, a trigger, a work kind, a verdict? |
| `protocol.ts` | Is this proposed work permitted right now, and why? |
| `state.ts` | What posture and triggers does a human currently declare? |

## Non-negotiable rules encoded here

1. **Triggers override the declaration.** A declared `operations` posture is
   forced back to `incubation` whenever any trigger is active, so a stale
   declaration cannot silently unlock building.
2. **Fails closed.** An unrecognised work kind is treated as building, not as
   compression.
3. **Override is explicit and visible.** Work may proceed during incubation
   only with `override: true`, and the verdict says so in its reason.
4. **Exit requires evidence, not mood.** Every exit criterion carries an
   evidence string whether it is satisfied or not.
5. **State is declared, never inferred.** `state.ts` is edited deliberately by
   a human. Nothing writes it at runtime.

## Naming

"Incubation" means this protocol and only this protocol. The eight-rung ladder
that carries a discovered hub from first observation to stewardship lives in
`src/atlas/candidate-ladder.ts` and is called the *candidate ladder*.

## Deliberately not built

Tables, permissions, routes, events, enforcement hooks in the build pipeline.
The evaluator is the decision boundary; wiring it into more surfaces waits
until this boundary survives use.
