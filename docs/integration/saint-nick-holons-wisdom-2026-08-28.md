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

## Three-business synthetic corpus (as observed 2026-08-28)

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

## Amendment — 2026-08-29 external recovery, payload not mounted

The 2026-08-28 observation above stands as history: the repository search did
not locate the corpus at that time. On **2026-08-29** the corpus was recovered
**outside** this repository as three 90-day synthetic fixture books. The upload
transport into the session is unavailable, so **no payload has been ingested**
and no rows have been fabricated.

The generic `THREE_BUSINESS_CORPUS_ABSENCE` / `NOT_LOCATED` claim is superseded
by a typed source registration in
`src/modules/saint-nick/lib/source-registry.ts`:
`THREE_BUSINESS_CORPUS_REGISTRATION`, state
`recovered_external_not_mounted`, with the prior `not_located` observation kept
in its `history`.

Registered manifest facts (fixture id · period · seed):

- TestBuilt Property Maintenance — `TBM-90D-2026-05-01` · 2026-05-01→2026-07-31 · seed 260503
- TestFlow Plumbing & Gas — `TFP-90D-2026-05-01` · 2026-05-01→2026-07-31 · seed 260502
- TestBrush Painting & Decorating — `TBP-90D-2026-05-01` · 2026-05-01→2026-07-31 · seed 260501

Row counts, scopes, operating doctrine and lifecycle/exception examples are
registered per book. Because the payload is not mounted, an unmounted fixture
reference **cannot become accepted evidence and cannot generate a gift**:
`validateWisdomEligibility` refuses it with `source_not_mounted`.

## Follow-up pass — receipts lens, eligibility seam, snapshots (2026-08-29)

- Eligibility seam: `src/modules/saint-nick/lib/wisdom-eligibility.ts`.
  `planWisdomDistribution` now validates first and produces **no manifest** on
  refusal. Codes: `stage_not_accepted`, `missing_source_refs`,
  `irreconcilable_source_refs`, `contradiction_exceeds_standing`,
  `source_not_mounted`. Every refusal is reason-bearing and inspectable.
- Audit lens: `src/modules/saint-nick/lib/receipts-audit.ts` (deterministic,
  read-only, no persistence) and `src/components/saint-nick/WisdomReceiptsPanel.tsx`,
  mounted as the third tab of `/atlas/holons` ("Saint Nick receipts"). It traces
  accepted development → eligible facet → routing decision → payload → provenance
  → withheld exclusions → chimney receipt → reconciliation, and distinguishes
  `not_applicable` from `withheld` from `outstanding`.
- Tests: `wisdom-eligibility.test.ts` (7), `receipts-audit.test.ts` (7),
  `wisdom-projection.snapshot.test.ts` (3 snapshots: cross-sector, same-sector
  differing relationship profiles, refused distribution),
  `e2e/atlas-holons-receipts.spec.ts` (6).

No-claims unchanged: no Holon is evidence-bearing, advisory or agentic; all 187
remain `template`; nothing was published, deployed or promoted.
