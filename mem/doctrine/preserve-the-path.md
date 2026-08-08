---
name: Preserve the Path
description: Absence is not one fact — Atlas distinguishes kinds of missing information and preserves the smallest chain (identity → event → transformation → evidence → outcome) needed to explain the present state
type: feature
---

# Preserve the Path (merged clarification, C17)

**Standing: merged into C17 Recursive Auditability as a clarification, not a new
article.** It introduces no subsystem, no hub, no agent, no recovery engine.

## Compressed claim

> A system that preserves only its successful state has lost part of the
> information required to understand that state.

Atlas already carries events, provenance, constraints, evidence, uncertainty
and history. This clarifies *why* those mechanisms matter and removes one real
ambiguity in the existing invariant.

## The ambiguity it removes

C17 obligation 2 required a body that cannot answer a field to return an
explicit **unobserved** standing with a reason. Reason was free text, so eight
materially different situations collapsed into one machine-readable state:

- information that never existed;
- information that existed but cannot currently be located;
- information deliberately deleted;
- information superseded by a later state;
- information corrupted or incompletely transmitted;
- information rejected by validation or governance;
- information whose provenance has been lost;
- information whose status is genuinely unknown.

**Amended obligation 2:** every `unobserved` declares an `absence` kind
alongside its reason. Default is `unknown` — never a more confident kind than
was actually established. This is a strengthening of an existing invariant, not
an addition to the spine.

## Core rule

Preserve enough of the path to explain the present state. Do not preserve
everything forever. Preserve the smallest useful chain:

```text
identity → event → transformation → evidence → outcome
```

At a boundary, prefer mechanisms that make it determinable: what entered, what
transformation was expected, what emerged, whether verification occurred, and
what remains unknown. The gateway refusal stages, `dedup_key` idempotency and
`registry_provenance` already carry this; nothing new is required for release.

## Constraint principle

Reliability does not eliminate constraints; it moves them. As transmission,
storage and computation become more reliable, the significant failure modes
migrate upward into interpretation, synchronisation, indexing, permissions,
provenance, governance and coordination. A highly reliable lower layer is not
evidence of a reliable system.

## Epistemic rule

An unexplained anomaly is neither proof nor noise by default. Record the
observation. Keep observation separate from hypothesis (C18 stages 1–5). Do not
promote an explanation because it is compelling; do not discard an observation
because no explanation exists. Repeated independent anomalies may later justify
investigation.

## Relationship to existing doctrine

- **C17 Recursive Auditability** — amended here (obligation 2).
- **C16 representation envelopes** — the four observability states still must
  never be collapsed; `absence` refines the fourth, it does not replace it.
- **C18 Epistemic Middleware** — supplies the observation/hypothesis
  separation; no change needed.
- **Universal Registry Framework** — "history is never discarded" is the same
  principle stated from the storage side.

No conflict found. Overlapping language compressed into the amendment above
rather than duplicated.

## Deferred (recorded, not followed)

1. **Absence provenance at rest.** Persisting absence kinds as first-class rows
   (who declared the deletion, under which policy) would require schema
   expansion. Deferred; the taxonomy is currently projection-time only.
2. **Anomaly register.** A durable place for observations with no hypothesis.
   Candidate branch off C18, not a hub. Deferred.
3. **Boundary transformation receipts.** Recording expected-vs-emerged shape at
   each gateway crossing. Deferred until a second consumer exists.

Discovery may continue; execution stops at the release boundary.
