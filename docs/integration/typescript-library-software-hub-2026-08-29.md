# The Jarrod Cobb TypeScript Library in Software Hub — Phase 2 (2026-08-29)

Phase 2 of `docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md`, implemented
on top of the green Phase 1 checkpoint `dd2a1cd23ab7187c1db28312cb5f3cfe0038cf35`.
Phase 1 Webhook Registry work was not modified.

## Programme identity

> **2026-08-28 naming amendment (binding successor):** the canonical
> public-facing/library display title going forward is **A Dictionary for the
> Holanaki of Computer Science**, credited **Compiled by Jared Cobb** (*compiled
> by*, not *authored by*). **The Jarrod Cobb TypeScript Library** remains the
> predecessor programme name / lineage alias; this document records what was
> implemented under the prior identity and is not retroactively rewritten.
> Programme lineage, provenance and the Scar Tissue corpus are unchanged, and
> no historical files or evidence names were renamed. Future Software Hub
> library overview/title surfaces use the canonical title + credit line.
> See `docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md` § Binding
> programme identity for the full amendment.

- Canonical name in code and UI at implementation time: **The Jarrod Cobb
  TypeScript Library** (superseded as display title by the amendment above;
  retained as predecessor / lineage alias).
- `Holonaki Library`, `Holonaki` and `Cobi Systems` are recorded as aliases with
  standing `unsettled_research_vocabulary`. They are not the programme's name and
  are not promoted into doctrine.
- Contract tag: `JarrodCobbTypeScriptLibrary/v0`.
- Central proposition: mature architectural requirements can be formalised as typed
  reusable knowledge carrying provenance, authority, maturity, reversibility,
  verification and equivalence.

## Source-of-truth split

| Concern | Owner |
| --- | --- |
| Pattern standing, maturity, lineage, reversibility | Software Hub library registry (`src/modules/software/library.ts`) |
| Identity, provenance, relationships, authority, audit | Atlas shared substrate |
| `THE-JARROD-COBB-TYPESCRIPT-LIBRARY-CS-DOCTORAL-PROVENANCE-CORPUS-2026-08-29.docx` | Versioned evidence projection only — **not** a truth owner |

The DOCX **is not present in this repository**. It was not parsed, not imported, and
no seeded pattern cites it as provenance (enforced by test). It is registered as an
evidence projection with `presentInRepo: false`.

## What was built

No migration, no table, no new registry, no new project or repository. The library is
a typed code/data registry extending the existing Software Hub, using the existing
typed-absence (`Field<T>` / `k()` / `u()`) and provenance primitives.

### v0 model

identity/version · pattern category · scar-tissue evidence refs · normalised
requirement · provenance refs with confidence · authority (`promotedBy`,
`implementationLinksGrantAuthority: false`) · maturity `observed | candidate |
validated | superseded` · reversibility (typed field) · verification receipts ·
Daodecimal equivalence (typed field) · implementation links (module/contract/test/
route/script/doc) · lineage `supersedes | refines | retracts` · publication state ·
typed uncertainty.

Source evidence is a separate entity (`ScarTissueEvidence`) with fixed standing
`source_evidence`. Promotion is an explicit relation; nothing becomes doctrine by
being present in the corpus.

### Seed counts

- **10** scar-tissue evidence entries, each with repository provenance.
- **12** patterns: 11 `validated`, 1 `candidate` (Daodecimal equivalence).
- Seeded patterns: identity/events/relationships/continuity · typed absence ·
  observed over presumed state · no parallel shadow architecture · provenance
  first-class · connection does not imply authority · nested projection is not a
  second truth · representation vs constitutional truth · append/supersede over
  silent overwrite · reversible bounded implementation · capability/permission
  boundary · Daodecimal equivalence (candidate).

### Enforced invariants

- A promoted pattern must reference existing evidence.
- Evidence must carry provenance and may only hold `source_evidence` standing.
- `validated` requires at least one verification receipt and a declared
  reversibility path.
- Lineage must resolve; a superseded predecessor must remain in the set with
  `superseded` standing rather than being deleted.
- Publication: public intent may never be `published`, may never imply
  unauthenticated exposure, and may never name a public artifact.
- A corpus may never be its own truth owner.

## Access and publication semantics

- `publication_intent: public`
- `current_availability: internal_preview`
- `public package / repository: unknown (never-existed)`
- `impliesUnauthenticatedExposure: false` (structurally pinned)

The lens sits behind the authenticated Atlas shell. Nothing was published or deployed.

## Files and routes

| Path | Change |
| --- | --- |
| `src/modules/software/library.ts` | New — v0 registry, evidence, invariants, traceability |
| `src/routes/_app.more.software.library.tsx` | New — `/more/software/library` |
| `src/modules/software/__tests__/library.test.ts` | New — 21 tests |
| `src/routes/_app.more.software.tsx` | Added the `Library` lens |
| `src/contracts/product-federation/v0/index.ts` | Added classification `research_programme` |
| `src/modules/software/federation.ts` | Registered the library declaration |
| `docs/integration/typescript-library-software-hub-2026-08-29.md` | This document |

Route sections: Overview · Pattern registry · Scar tissue evidence · Equivalence ·
Verification receipts · Implementation links · Publication · Open questions.
Traversal works both directions (evidence → pattern → implementation, and
implementation → pattern → evidence) via `patternsForEvidence`,
`evidenceForPattern` and `patternsForImplementation`.

## Federation

The Product Federation Registry was extended with one declaration:

- `softwareId: jarrod-cobb-typescript-library`
- classification `research_programme` (new, added deliberately rather than forcing
  the library into `deep_product_holon` or `tooling`)
- embodiment `nested_only`; Atlas mount `implemented` with code/test/doc evidence
- `lovableProjectId` and standalone entry typed `never-existed` — no project or
  repository was fabricated
- `grantsAuthority: false`; capabilities are `read` only, on
  `library.patterns` and `library.scar_tissue`
- release status `internal`

## Test evidence

- `src/modules/software/__tests__/library.test.ts` — 21 tests
- Federation/contract suites re-run: 61 tests across 5 files, all passing
- Typecheck clean on changed files; `/more/software/library` renders under the
  authenticated shell.

## Residual typed unknowns

1. The doctoral provenance corpus DOCX is not in the repository (`cannot-locate` for
   its content; registered as a not-present projection).
2. Daodecimal equivalence has no in-repo mapping — typed `cannot-locate`, and the
   pattern remains `candidate`.
3. Whether durable contribution state (and therefore a migration) is required is
   undecided; v0 is deliberately code-resident.
4. Alias vocabulary remains unsettled research language.

## Next safe step

Mount the doctoral corpus as a real evidence projection (repo path or storage
reference) so that corpus-derived claims can be cited without inference, and decide
whether promotion events need durable state before adding any table.

## Deferred — Founder operator triad (recorded only, NOT implemented)

1. **Founder's Hub inside Atlas** — private operator projection, never on the public
   unauthenticated surface.
2. **Founder's Compass** (`2429f7fa-3f0f-40b1-89d1-365074876afa`) — separate tool
   consuming read-only `AtlasSnapshotAdapter/v1` snapshots; not a truth store.
3. **Founder-mode Software Hub** — permissioned projection over the same Software
   Hub truth; not a second database.

These exist only as deferred open questions (`q.founders-hub`, `q.founders-compass`,
`q.founder-mode-hub`) in the library registry and in this document. No founder
screens, permissions or routes were created.
