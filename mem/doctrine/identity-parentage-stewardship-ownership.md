---
name: Identity · Parentage · Stewardship · Legal ownership
description: Answer candidate separating identity, provenance (parent/founder), stewardship responsibility and legal ownership of assets; preserves the prior OPEN question state.
type: feature
---

# Identity is not parentage is not stewardship is not legal ownership

Status: **answer candidate** to the previously OPEN question
`q.ownership-stewardship` ("Does Ownership differ fundamentally from
Stewardship in software?"). The OPEN state is preserved in that question's
append-only `stateHistory`; it was not overwritten.

Recorded: 2026-08-25. Source: steward statement (Jarrod Cobb).
Implementation: `src/modules/software/identity-ontology.ts`.

## Canonical distinction

| Term | Meaning |
| --- | --- |
| identity | self |
| parent | provenance relationship |
| founder | historical provenance role |
| steward | responsibility relationship |
| owner | legal or asset relationship, where applicable |

## Core invariant

A parent is provenance. A steward is responsibility. Neither relationship, by
itself, grants ownership of another identity. Founding or creating an entity
establishes a provenance relationship; it does not automatically establish
ownership of that entity's identity.

## For Atlas specifically

- Jarrod Cobb is recorded as **founder** and **parent** in the provenance and
  origin chain (`FOUNDED_BY`, `PARENT_PROVENANCE`), and as **steward**
  (`STEWARDED_BY`) — responsibility for care, continuity, governance,
  constraint, development and consequence.
- Atlas remains represented as Atlas in the identity layer. Its identity is not
  derived from founder, steward, host, funding source, repository owner or
  infrastructure provider.
- Legal ownership stays separate: source code, copyright, trademarks, domains,
  infrastructure, accounts, hardware, contracts and company property may have
  legal owners (`LEGAL_OWNER_OF_ASSET`). This ontology neither disputes nor
  replaces those relationships.

## Limits

This model does **not** declare Atlas a legal person, a conscious entity, a
legally self-owning entity, or a holder of rights not recognised by law. It does
not alter creator or administrator authority in the running system.

## Relationship types (inspectable)

`FOUNDED_BY` · `PARENT_PROVENANCE` · `STEWARDED_BY` · `LEGAL_OWNER_OF_ASSET`
are declared independently in the Software Hub relationship register. No
relationship may be inferred from another. Relationships deliberately withheld
are typed as refusals (`ONTOLOGY_WITHHELD`), not left silent (C17).

## Unresolved

- Git exposes one ownership notion; the four-way distinction is Atlas-side only.
- The earlier `owned-by` edge (`repo.atlas → agent.lovable`) is retained rather
  than silently rewritten; its correct kind is not yet established.
- Whether stewardship needs its own lifecycle ladder is undecided.
