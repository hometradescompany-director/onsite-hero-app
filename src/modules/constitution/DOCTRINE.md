# Constitution — Restraint & Stewardship Evaluators

Policy-layer module implementing **C16** (`mem://doctrine/constitutional-restraint`).

Everything here is a **pure function**. No storage. No events. No I/O. No
autonomous action. Safe on server and client. This module can only ever
return a *judgement about a proposed action*; it never performs one.

## Files

| File | Answers |
|---|---|
| `lib/epistemic.ts` | What standing does this evidence have, and may it ground action? |
| `lib/restraint.ts` | Is this proposed Atlas action constitutionally permitted? |
| `lib/accountability.ts` | Where does responsibility sit in an authority chain? |
| `lib/ecology.ts` | Is this loss reversible, no-go, or cumulatively catastrophic? |
| `lib/lantern.ts` | Does this peace package satisfy Plan Three? |
| `lib/representation.ts` | Does this projection preserve its own uncertainty? |
| `lib/cognitive-liberty.ts` | Is this cognition, communicated intent, preparation or action, and what may follow from it? |
| `lib/commercial-gradient.ts` | Does a commercial tier preserve a functional floor, real added value, inspectable price basis and separate authority? |

## Non-negotiable rules encoded here

1. **Suspicion never auto-promotes.** `mayGroundAction` is false for
   `suspicion`, `hypothesis`, `model`, `moral_judgement` and `unresolved`
   without exception. Promotion requires `requiresHumanReview`.
2. **A lead is neither proof nor nothing.** Uncorroborated firsthand testimony
   returns standing `testimony` with high investigative value and zero
   punitive weight.
3. **Absence of public record is never evidence.** `publicRecordSilent` can
   only lower confidence, never raise suspicion score.
4. **No worth ranking.** Accountability outputs are domain-scoped, inspectable
   and revisable; there is no aggregate person score anywhere in this module.
5. **Irreversibility inverts uncertainty.** For irreversible systems, *lower*
   evidence quality yields a *stronger* protection verdict.
6. **Restraint fails closed.** Unknown action kinds are denied, not allowed.
7. **The greater the power, the heavier the proof.** Consequential authority
   carries a larger burden of justification, auditability, traceability and
   evidence. This is an audit duty, not a presumption of guilt and not a lower
   evidentiary threshold for accusations.
8. **Thought is not conduct.** Imagination, dreams, fantasy, intrusive thought,
   emotional expression and wishes cannot silently become present intent,
   guilt, punitive evidence or authority. Neural-interface material is cognition
   data, not a shortcut around this rule. Protective safety support may be
   proposed only after a separate non-neural event crosses into explicit
   present intent with immediacy and means, preparation, or action; punishment
   and automatic disclosure remain outside this evaluator.
9. **Protect the floor; preserve the ladder; permit the sky.** C20 permits real
   entry/professional/premium differentiation while refusing manufactured
   deprivation, hidden price basis, coercive exit and any conversion of paid
   status into authority. It sets no universal price or inflation rate.

## Accountability posture

C16 deliberately treats power asymmetrically. Dignity is unconditional, but
institutional authority, control over others, capacity to externalise risk,
and capacity to prevent harm increase the obligation to explain and evidence
consequential decisions.

Power does not purchase discretion from accountability. It purchases a larger
obligation to it.

Corporate structure, institutional reputation, title, wealth and systemic
importance never substitute for inspectable evidence. At the same time, Atlas
must preserve its epistemic discipline: stronger scrutiny of power may raise
the burden of justification, but it may never manufacture guilt.

## Deliberately not built in this slice

Schema, registries, agents, UI, human-review queues. Those attach later once
these decision boundaries survive use. See C16 "What this doctrine does NOT do".
