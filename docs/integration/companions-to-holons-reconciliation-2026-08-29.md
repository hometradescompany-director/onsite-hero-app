# Companions → Holons — reconciliation pass 1 (2026-08-29)

Source of truth: `docs/seed/atlas-holons-occupational-identity-registry-seed-v0.1-2026-08-29.md`.

## What changed

- **Active name.** "Holons" is now the user-facing and planning name. Human-facing
  cards use plain identities (Plumber, Carpenter, Accountant); "Holon" is the
  architectural class, not a required title.
- **Canonical route.** `/atlas/holons`. `/atlas/companions` is preserved as a
  redirect alias so bookmarks and dated evidence still resolve.
- **Search.** The command palette entry is "Holons" with the historical name in its
  search value, so "Companions" still retrieves the successor surface.
- **Registry data.** `src/modules/holons/taxonomy.ts` carries the 187 founding
  template identities across 12 sectors, in seed order and numbering.
- **Stage boundary.** `src/modules/holons/stages.ts` introduces
  `template → instantiated_identity → evidence_bearing_entity → advisory_entity →
  delegated_bounded_agent`, plus an authority-envelope validator.

## What deliberately did NOT change

- No bulk rewrite of historical plans, screenshots, migrations, dated claims or
  database history. The word "Companions" stays where it was published.
- No database migration. `public.entity_register` keeps its rows, continuity
  numbers, codes, cultures, tiers and houses untouched. The Hellenic → founding
  Wisdom branch mapping in `src/modules/holons/founding.ts` is additive and
  read-only.
- No agents were activated. All 187 entries default to `template` standing.
- No Threshold Guardian, Ethical Review Panel, Diamond Academy or other deferred
  runtime institution was implemented.

## Provisional labels

The stage names above are **adapter labels**, not the canonical Atlas spiral.
The canonical stage source was not recovered during this pass; the labels exist
to keep the boundary inspectable and must be replaced when it is reattached.

Publication status (`active` / `dormant` / `held`) remains a visibility fact only.
`stageFromPublicationStatus()` is constant by design: authority is never inferred
from visibility.

## Technical debt carried forward

| Item | Why it remains |
| --- | --- |
| `src/modules/companions/**` module path | Renaming would churn every import and the Hall manager for no behavioural gain. |
| `public.entity_register`, `persona_threads`, `persona_messages` | Renaming production schema is migration risk without benefit this pass. |
| `COMPANIONS_ENABLED`, `CompanionsAdapter`, `MYTHIC_INTEGRATION_MANIFEST` | Internal contract names; lineage is real and should stay visible. |
| `/more/hall` "Hall Manager" copy | Governs the historical register directly; renamed later with the schema. |

## Typed absences (known, not silent)

Recorded in `HOLON_TYPED_ABSENCES`: occupational knowledge ingestion,
jurisdiction/licensing (OSCA/SFIA/O*NET) crosswalks, evidence gathering, finished
portrait research, and the canonical spiral stage names.

Occupational templates use restrained derived sigils, not fabricated portraits.
The founding ten keep their existing portraits and visual family. The Oracle
remains The Oracle; Lady Science is a reserved, deferred successor that must not
overwrite it.

## Next safe action

Reattach the canonical spiral/stage source and replace the provisional adapter
labels before any template is promoted past `template`.
