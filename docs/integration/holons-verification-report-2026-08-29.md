# Holons reconciliation — verification report (2026-08-29)

Scope: verification and UI-filter pass on top of reconciliation pass 1. No runtime
institution (Threshold Guardian, Ethical Review Panel, Diamond Academy) was
implemented, no migration was run, nothing was published.

## Seed provenance

- Source of truth: `docs/seed/atlas-holons-occupational-identity-registry-seed-v0.1-2026-08-29.md`
  (verbatim copy of the uploaded seed v0.1, 2026-08-29).
- Reconciliation note: `docs/integration/companions-to-holons-reconciliation-2026-08-29.md`.

## Counts (asserted by test, not by hand)

| Fact | Value |
| --- | --- |
| Template identities | 187 |
| Sectors | 12 |
| Founding Wisdom Cohort | 10 (Socrates → Mnemosyne, within Civilisational Memory and Wisdom) |
| First construction cohort | 20 |
| Entries at `evidence_bearing_entity` or above | 0 |

## Files changed this pass

| File | Change |
| --- | --- |
| `e2e/atlas-holons.spec.ts` | New. Renders `/atlas/holons`, asserts a 307 in the `/atlas/companions` redirect chain, asserts the historical name still retrieves the surface (search + command palette), asserts cohort filtering yields 20 cards and opens no conversational surface. |
| `src/modules/holons/__tests__/holons-authority-seam.test.ts` | New. Authority and no-silent-promotion seam. |
| `src/routes/atlas.holons.tsx` | Added a standing filter alongside the existing sector, search and first-cohort filters. |
| `src/modules/companions/banter/fact-vignettes.ts` | Defensive: a memory read without a `facts` array is treated as "no remembered facts" rather than crashing the hall. |
| `src/modules/companions/components/GalleryBanter.tsx` | Same absence handling at the call site. |

## Test results

- `vitest run src/modules/holons` — 24 passed (2 files).
- `playwright test e2e/atlas-holons.spec.ts` — 4 passed.
- `tsgo --noEmit` — clean.

## What the authority seam proves

- Every one of the 187 templates fails `canConverse`, `canAdvise` and `canAct`.
- The capability predicates take stage only — no role, permission or capability
  input exists, so broadening permissions cannot grant advisory standing.
- `HolonTemplateCard` references no persona, chat, thread or summon surface;
  `PersonaChat` is fed solely by the register-backed `PortraitFrame`.
- `stageFromPublicationStatus` is constant: `active`/`dormant`/`held` never
  imply authority.
- The taxonomy and founding modules contain no instantiate/promote/upgrade path
  and no database write, so no template can become evidence-bearing without
  explicit evidence input.
- `validateAuthorityEnvelope` rejects delegation missing expiry, reversibility
  or human escalation.

## Remaining technical debt

- `src/modules/companions/**`, `public.entity_register`, `persona_threads`,
  `persona_messages`, `COMPANIONS_ENABLED` and the `/more/hall` "Hall Manager"
  copy keep the Companions lineage deliberately.
- Stage labels remain provisional adapters until the canonical Atlas spiral
  source is reattached.
- Typed absences unchanged: occupational knowledge ingestion, jurisdiction and
  licensing crosswalks, evidence gathering, finished portrait research.

## Commit

Verified against working tree at parent commit `6247dfbdd2a68efe0600f5668f0f4c78d27c007b`.
