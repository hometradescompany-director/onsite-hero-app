# Saint Nick × Holons — wisdom distribution integration note (2026-08-28)

Bounded reconciliation pass. No repository reorganisation, no HTC extraction, no
HomeFlow ownership change, no publication, no deployment, no new external
authority.

## Goal 1 — A1-A1 kept alive explicitly

Before this pass, `A1A1` appeared only as an incidental system-name mention in
`mem/changes/POST-PR5-GOOGLE-CLOUD-SEED-INCUBATION-2026-08-18.md` and
`mem/changes/PR6-POST-BASELINE-HARDENING-2026-08-18.md`. No doctrine entry
existed.

Added `mem/doctrine/a1-a1-perspective-lock.md`: A1-A1 is an active, unresolved,
perspective-dependent entity-interface / agent class. Macro scale = potentially
millions of front-edge entity-interfacing agents; micro scale = the geometry may
invert into a denominator / backend process layer. Product and system topology
does not supersede the model; silent omission from a diagram is not resolution.
The lock is explicitly provisional and ratifies nothing. Indexed in
`mem/index.md`; regression gate at
`src/modules/constitution/__tests__/a1-a1-perspective-lock.test.ts`.

## Goal 2 — Wisdom distribution over existing Saint Nick machinery

Saint Nick remains a projection over Event + Capability + Relationship +
Provenance. No new primitive, no new tables, no routes, no events.

- `src/modules/saint-nick/lib/wisdom.ts` — `WisdomPackage` / `WisdomFacet`
  (form, standing, sources, uncertainties, contradictions), `holonRecipient`,
  `toDevelopment`, `renderWithProvenance`, `planWisdomDistribution`,
  `assertNoAuthorityGranted`, `standingAfterDelivery`.
- `src/modules/saint-nick/lib/synthetic-corpus.ts` — ingestion interface,
  fixture schema, demonstration fixture, typed absence.

Authority seam unchanged: gifts are `notification` only; recipient capabilities
are relationship facts; advisory/agentic capabilities are refused at
construction; `standingAfterDelivery` is constant `template`.

## Three-business synthetic corpus

Searched the repository (`painter`/`fencer`/`plumber`/`synthetic`/`work day`
across `src`, `mem`, `docs`, `supabase`). The only matches are the Holons
taxonomy and seed docs. **The corpus is not in this repository.** Recorded as
`THREE_BUSINESS_CORPUS_ABSENCE` with absence type `NOT_LOCATED`. The bundled
`DEMONSTRATION_CORPUS` carries `provenanceClass: "demonstration"` and every
derived facet says so in its uncertainties. No replacement corpus is presented
as the original dump.

## Verification

- `vitest run src/modules/saint-nick src/modules/constitution/__tests__/a1-a1-perspective-lock.test.ts` — 42/42 passing (5 files).
- `vitest run src/modules/holons` — 34/34 passing; all 187 templates remain at
  `template` standing.
- `tsgo --noEmit` clean for the touched modules.

## Remaining absences and no-claims

- The three-business corpus is external and unrecovered.
- Role → sector routing is a provisional relationship map, not doctrine.
- The A1-A1 perspective model is preserved, not ratified; its layer (Reality /
  Policy / Projection) is unresolved.
- No Holon is evidence-bearing, advisory or agentic. Nothing was published,
  deployed, migrated or promoted.
