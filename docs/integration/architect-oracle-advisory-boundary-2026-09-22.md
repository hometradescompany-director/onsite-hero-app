# Architect–Oracle advisory boundary

**Captured:** 2026-09-22  
**Status:** implemented as a pure, non-authoritative contract

## Change

Atlas now has a small contract for two complementary advisory contribution shapes:

- **Architect** — proposes structural fit, boundaries and invariant-preserving change.
- **Oracle** — forecasts possible consequences with explicit evidence and bounded confidence.

Both outputs remain advisory. Neither role can authorize execution.

## Existing lineage preserved

This change does not create a new identity or rename an existing one.

- **System Architect** remains a governance workflow for architecture changes.
- **The Oracle** remains the preserved Founding Wisdom Cohort identity.
- Vitruvius remains the existing architect-and-engineer portrait.
- No role is merged with another, elevated above Atlas authority, or treated as a source of truth.

The pairing is a useful systems-design relationship, not an import of *The Matrix*
fictional universe into Atlas canon. The cultural comparison is retained as
interpretation and design stimulus, not evidence of origin or equivalence.

## Architecture gate

### What does it own?

No persistent data. It owns only validation of the advisory contribution envelope.

### What does it know?

Role, contribution kind, evidence references, bounded confidence, certainty claims
and execution-authority claims.

### What events does it emit?

None in this slice. The evaluator is pure.

### What relationships does it maintain?

No stored relationships. It requires callers to preserve:

- Architect → structural proposal → evidence
- Oracle → consequence forecast → evidence
- Advice → no execution authority

## Invariants

1. Role and contribution kind cannot be silently collapsed.
2. Advice without an evidence reference is refused.
3. Forecast confidence is bounded to the inclusive range 0–1.
4. A forecast cannot claim certainty.
5. Advice and prediction cannot claim execution authority.
6. A refusal preserves every applicable reason rather than hiding the path.
7. Human or otherwise separately constituted authority remains external to this contract.

## Relationship to Holonatta

A later projection may render accepted advisory contributions as semantic traces:

- structural proposals as constraint/boundary traces;
- consequence forecasts as branching possibility traces;
- evidence references as provenance traces;
- refusal reasons as typed absences or blocked transitions.

That projection is deliberately deferred. Glyphs, colours and animation must remain
derived presentation; they may not invent causality, authority, evidence or certainty.

## Verification

Focused Vitest coverage exercises accepted contributions and falsifies:

- role/kind collapse;
- missing evidence;
- invalid confidence;
- forecast certainty;
- execution-authority claims;
- incomplete refusal reporting.

Repository CI remains the execution authority for the committed test suite.
