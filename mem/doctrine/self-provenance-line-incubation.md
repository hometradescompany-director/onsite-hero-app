---
name: Atlas Self-Provenance Line (incubating seed)
description: Projection over Event + Provenance + Relationship + Time that reconstructs Atlas's own state lineage, with observation zones, a historical-ingestion adapter seam, and a consequence-weighted ethical-development guardian. Does not resolve AI Memory contradiction #3.
type: feature
---

# Atlas Self-Provenance Line — candidate, incubating

Layer: **Projection**. It introduces **no new Reality primitive** and **no new
storage**. It composes what already exists: the event spine, provenance,
relationships, and time.

Explicitly **not** a resolution of
[open contradiction #3 — AI Memory](mem://doctrine/open-contradictions). Memory
is not promoted here. If #3 later resolves toward "authoritative", this seed is
the projection that would sit *over* that decision, not the decision itself.

## Compressed doctrine

> Atlas must be able to answer, about herself: what changed, when it occurred
> versus when it was recorded, from which observation boundary, on whose
> evidence, with what standing — and what remains unknown.

Bulk source material (screenshots, Lovable history, Git history, documents,
logs) stays **external**. Only minimal observable facts with provenance are
parsed into Atlas-native events. Atlas stores the *claim and its standing*, not
the artefact.

## Observation zones

Zones are provenance/observation metadata on an existing fact. They are not
separate universes, not registries, not new primitives.

- **internal** — emitted from within Atlas's own governed runtime and
  constitutional machinery. Natively witnessed.
- **external** — entered through an adapter or external evidence source,
  including retrospective historical reconstruction. Never witnessed natively.
- **boundary** — a change in *what Atlas can observe at all*: a connector
  granted, an adapter added, an access path lost. Precedent:
  [Observer Boundary 2026-08-26](mem://changes/OBSERVER-BOUNDARY-2026-08-26).

## Standing and the no-backdating rule

Reuses the existing epistemic vocabulary (`observed | derived | asserted |
unknown`, plus the typed-absence taxonomy of
[Preserve the Path](mem://doctrine/preserve-the-path)).

Hard rules:

- Retrospective reconstruction may never be labelled `observed` by Atlas. It is
  at best `derived` from an external source, or `asserted` by a steward.
- `occurredAt` and `recordedAt` are always distinct fields. A recording
  timestamp is never evidence of when the underlying change happened.
- Nothing may be written that makes Atlas appear to have existed earlier, or to
  have witnessed more, than the evidence supports.
- Absence is typed, never silent.

## Adapter seam (declared, not built)

`historical_state_ingestion`: source stream → parse observable facts → emit
minimal Atlas-native events carrying provenance and zone → move on. No media
retention by default; artefacts remain external unless another subsystem
explicitly governs them.

This is **not Saint Nick**. Saint Nick distributes *accepted developments
downstream*; this seam *reconstructs upstream history*. They meet only in that
both carry provenance.

## Ethical-development guardian (consequence-weighted)

Generalises the Threshold Guardian pattern already implemented for security in
`src/modules/diamond`. Diamond stays the security specialisation; this is the
self-development specialisation. Same shape, different question:

> May Atlas's own capability, reach or autonomy advance one more step, given
> the consequence of that step and the review that actually exists?

Consequence is measured across capability, external reach, autonomy, economic
weight, data sensitivity, irreversibility and societal consequence. The
approval burden rises with the measured tier. **"Six people" is not doctrine** —
quorum and independence requirements scale with tier.

Fail-closed outcome, stated plainly:

> Further development at this consequence tier is blocked until the required
> review body exists and its provenance-bearing review obligations are
> satisfied.

Invariants: no self-approval by Atlas; no silent consensus (approvals,
dissents, abstentions, declared conflicts, missing reviews and refusals are all
recorded); an unrecognised transition is refused, not permitted.

Implemented only as a **pure evaluator** (`src/modules/self-provenance`) in the
same posture as `src/modules/constitution` and Diamond's guardian: it returns a
judgement. It performs no I/O, grants nothing, and blocks nothing at runtime
because nothing currently calls it.

## Council — deferred governance identity

A real review council must consist of accountable living reviewers with
external authority, declared scope, declared conflicts and liability. Recorded
here as a deferred identity/relationship pattern only: **no council runtime, no
autonomous council, no membership table.**

[Mythic Senate](mem://features/mythic-senate) must **not** be used as this
panel. It is a representation layer with no authority.

## Deferred credit / capability economy

The existing deferred credit/capability seed stays deferred; this line does not
activate it. Recorded dependency for the future: earned capability expansion
should require this provenance line plus guardian review, so Atlas cannot gain
consequential capability without an inspectable history of what she did, what
evidence justified it, and who authorised it.

## Unresolved, honestly

- #3 AI Memory unresolved: whether this line is *only* a projection, or the
  read surface of an authoritative memory registry, cannot be settled yet.
- No consequence *measurement* exists — tiers must currently be declared by a
  steward, not inferred. Inferring one's own consequence tier is itself a
  capability that would need review.
- The `Home Trades → ? → Atlas` intermediate remains `not_locatable`; this seed
  must not be used to fabricate the missing link.
- Sovereign-identity applicability (per
  [Fractal Sovereignty](mem://doctrine/fractal-sovereignty)) is unexamined:
  whether dependent identities get their own line, or inherit Atlas's, is open.

## Reversibility

Delete `src/modules/self-provenance` and this article. Nothing else references
them; no schema, route, event or stored row was created.
