# Holon Genome — implementation plan (five slices, TDD)

Spec: `docs/superpowers/specs/2026-12-20-holon-genome-design.md`. Scope is exactly five slices.
No migration, secret, publish, agent activation or authority grant.

## Slice 1 — doctrine and contract
- [ ] `src/modules/holon-genome/DOCTRINE.md` with the eight required invariants and the metaphor note.

## Slice 2 — typed topology
- [ ] `src/modules/holon-genome/types.ts`: `Orientation`, `GenomeField`, `Possibility`, `FocusState`,
      `FocusIntent`, `Encounter`, `RelationshipTrace`, `NamingDisposition`, `NameRecord`,
      `ContinuityThread`, `ReturnRecord`, `GenomeEvent`, `HolonGenomeSnapshot`, `GenomeRefusal`,
      `GenomeResult`, `TransitionEnvelope`. All `readonly`, discriminated unions.

## Slice 3 — engine
- [ ] Write `__tests__/engine.test.ts` first; run; confirm it fails (module missing).
- [ ] `digest.ts`: `canonicalGenomeDigest(value)`.
- [ ] `engine.ts`: `createGenomeSeed`, `orientGenome`, `directFocus`, `recordEncounter`,
      `proposeName`, `resolveName`, `returnInheritance`.
- [ ] Tests: premature naming, revisable naming, forged previous digest, resonance without sameness,
      self-authorisation, focus beyond field, exact replay, key-order digest, purity scan.
- [ ] `bunx vitest run src/modules/holon-genome`

## Slice 4 — projection and scenarios
- [ ] Write `__tests__/projection.test.ts` first; run; confirm it fails.
- [ ] `projection.ts`: `GenomeProjection<R>`, `ICHINEN_SANZEN`, `coordinateAt`, `indexOfCoordinate`,
      `COORDINATE_COUNT = 3000`.
- [ ] `fixtures/scenarios.ts` (five scenarios, pinned digests) and `replay.ts` (`replayScenario`).
- [ ] `index.ts` barrel.

## Slice 5 — laboratory
- [ ] `src/components/holon-genome/GenomeLabPanel.tsx` (read-only).
- [ ] Fifth tab "Genome lab" in `src/routes/atlas.holons.tsx`; existing four tabs untouched.
- [ ] `e2e/atlas-holons-genome.spec.ts`: select scenario, forward/back/reset, pre/post name
      comparison, no-authority and sameness-unknown labels, no horizontal overflow at phone width.

## Verification
- [ ] `bunx vitest run src/modules/holon-genome src/modules/holons src/modules/holonarchy`
- [ ] typecheck (`tsgo -b --noEmit`) and `bun run build`
- [ ] browser check of the lab
- [ ] `docs/integration/holon-genome-v0.1-receipt-2026-12-20.md`
- [ ] one commit

## Status at stop (2026-12-20, credits exhausted)
- Done: design spec, this plan, Slice 1 (`DOCTRINE.md`), Slice 2 types (`types.ts`).
- Written but parked: `__tests__/engine.test.ts.pending`, `__tests__/projection.test.ts.pending`
  (observed failing: module `../index` missing). Rename back to `.test.ts` when Slice 3 starts.
- Untouched: `digest.ts`, `engine.ts`, `projection.ts`, `fixtures/scenarios.ts`, `replay.ts`,
  `index.ts`, the Genome lab panel and tab, the browser test, the verification receipt.
- `DOCTRINE.md` lists files that do not exist yet.

## Status at checkpoint (2026-12-26, continuation)
- Done: Slice 3 (`digest.ts`, `engine.ts`), Slice 4 (`projection.ts`, `fixtures/scenarios.ts`,
  `replay.ts`, `index.ts`), Slice 5 (`GenomeLabPanel.tsx`, fifth tab). Parked tests restored: 30 pass.
- Not done: `e2e/atlas-holons-genome.spec.ts` (a sandbox browser script was run instead); a complete
  local production build (ran out of memory).
- Receipt: `docs/integration/holon-genome-v0.1-receipt-2026-12-20.md`.
