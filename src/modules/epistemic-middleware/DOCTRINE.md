# Epistemic Middleware — Stewardship Pipeline

Policy-layer module implementing the **C18 candidate**
(`mem://doctrine/epistemic-middleware`).

Position in the stack:

```text
Atlas Constitution
  -> Epistemic Middleware   <- this module
    -> Doctrine
      -> Registries
        -> Agents
          -> Applications
```

Everything here is a **pure function**. No storage. No events. No I/O. It
returns a judgement about whether a proposition has *earned* its next step.

## Files

| File | Answers |
|---|---|
| `lib/pipeline.ts` | Which stage has this proposition actually reached, and may it enter doctrine? |
| `lib/economics.ts` | Should this idea be captured, pressure-tested, briefed, or left dormant? |
| `lib/scoreboard.ts` | How does each enduring framework — including Atlas — currently score? |
| `lib/museum.ts` | What role does this object already hold in continuity, before any use question? |
| `lib/descent.ts` | What load-bearing structure may a metaphor encode, without treating the metaphor as evidence? |

## Non-negotiable rules encoded here

1. **No stage may be skipped.** `reachedStage` is the furthest *contiguous*
   satisfied prefix. A claimed stage with no supporting evidence is listed in
   `unearnedClaims` and contributes nothing.
2. **Origin is not evidence.** Age, novelty, popularity, ridicule and authority
   are discounted appeals. They never raise confidence.
3. **Doctrine is earned.** `mayEnterDoctrine` requires every prior stage plus
   explicit recorded human ratification.
4. **Uncertainty is preserved.** Confidence saturates below 1.0 and is reduced
   by contradictions, failed predictions and open unknowns.
5. **Most ideas never become doctrine.** Triage defaults to cheap preservation.
6. **No framework is eliminated.** `eliminated` is `false` by type, and Atlas is
   inserted onto its own scoreboard when absent.
7. **Use is not stewardship.** An unanswered continuity question blocks every
   action question.

## Developmental provenance

- Compiled from the conversation arc that produced C16 (restraint) and C17
  (recursive auditability). It does not add new doctrine; it names the process
  by which doctrine was already being earned.
- The word "middleware" was chosen deliberately over "protocol": it is the
  operating discipline every expedition passes through, not a document.
8. **Structural completion is not experiential maturity** (Fruit Maturity
   Principle). `assessMaturity` reports a band orthogonal to the pipeline;
   `scoreDoctrineCandidate` refuses `eligible_for_review` while the band is
   `green`, however complete and ratified the record is. The middleware itself
   holds a scoreboard entry and is not exempt for being foundational.
9. **Altitude triggers descent, not dismissal.** Symbolic language is preserved
   while `assessMetaphorDescent` walks `surface → geometry → gravity → substrate
   → root`. Later layers cannot skip missing earlier layers. The root is a
   mechanism candidate, never automatic evidence or external ontology, and must
   re-enter the ordinary C18 pipeline for evidentiary promotion.

## Scoring API

`lib/score.ts` composes pipeline + triage + maturity into one
`DoctrineCandidateScore` with a verdict of `held` / `research` /
`eligible_for_review`. Transports are thin: `src/lib/epistemic-middleware.functions.ts`
(server fn) and `/api/public/v1/epistemic-score` (gateway-scoped). Neither
stores, emits, nor mutates anything.
