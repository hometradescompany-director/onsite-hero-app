# Mythic Halls module boundary

This module is the smallest executable projection of
`mem/features/mythic-halls.md`.

- **Owns:** eligibility evaluation and the immutable projection shape.
- **Knows:** opaque references supplied by existing identity, event, evidence,
  decision, contradiction, and stewardship owners.
- **Emits:** nothing. The evaluator returns a decision; callers do not receive
  permission to persist or publish it.
- **Relationships:** reference-only. It creates no registry, table, identity,
  evidence, decision, or event.

The module is pure and fail-closed. It cannot nominate, ratify, store, publish,
simulate, rank, contact, or grant authority. A successful evaluation means only
that the supplied reference shape is eligible to be rendered as governed
remembrance. It is not proof that the references exist, that a decision is
valid, or that admission has occurred.
