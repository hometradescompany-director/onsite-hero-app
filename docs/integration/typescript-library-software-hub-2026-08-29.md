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

## Amendment — 2026-08-29: naming successor landed, manifest-driven rendering

Additive record. Nothing above is retracted or retroactively renamed; this
section supersedes earlier wording on **display naming only**.

- Provenance: `docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md`,
  section `Binding programme identity` (2026-08-28 naming amendment).
- Canonical public-facing/library display title: **A Dictionary for the
  Holanaki of Computer Science**. Credit line: **Compiled by Jared Cobb**
  (*compiled by*, never *authored by*).
- **The Jarrod Cobb TypeScript Library** is preserved as the predecessor /
  lineage alias with an explicit `naming_presentation_successor` relation. This
  is a presentation successor, not a new programme and not an erasure.
- `Holonaki Library`, `Holonaki` and `Cobi Systems` remain unsettled research
  vocabulary — recorded, not lineage and not titles.

### Manifest-driven metadata layer

`src/modules/software/library-manifest.ts` imports the manifest markdown as raw
text and parses the binding identity fields. It fails closed: a missing, empty
or ambiguous field throws `LibraryManifestError` at module load, so the build
breaks rather than rendering a stale literal. There is no fallback title or
credit string in the UI. `src/modules/software/library-presentation.ts`
projects that identity into the typed naming set consumed by Software Hub.

### Unchanged by design

Software id `jarrod-cobb-typescript-library`; contract tag
`JarrodCobbTypeScriptLibrary/v0`; evidence projection filename
`THE-JARROD-COBB-TYPESCRIPT-LIBRARY-CS-DOCTORAL-PROVENANCE-CORPUS-2026-08-29.docx`;
all Scar Tissue ids, evidence refs and provenance links; historical document
names, including this one.

### Surfaces updated

`/more/software/library` heading, page/OG title, overview canonical-title field
and visible credit line; Product Federation Registry `displayName` for
`jarrod-cobb-typescript-library` now reads from the manifest-derived title.

### Tests

`src/modules/software/__tests__/library-presentation.test.ts` enforces exact
title/credit parsing, fail-closed behaviour, the successor/alias relation,
stable id and contract, federation `displayName`, the unchanged corpus
filename, resolution of every pattern `evidenceRef`, and the continued presence
of `scar.silent-overwrite` with its provenance — the evidence that motivates
append/supersede over silent overwrite.

Nothing was published or deployed.

## Amendment — 2026-08-29 (later): manifest-driven successor rendering landed

Append-only. Nothing above is rewritten.

- **Machine source of naming:** `docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md`, section `## Binding programme identity`, imported as raw markdown and parsed at build/test time. Canonical display title, credit line, amendment date and predecessor name are extracted from that text; there are no fallback literals in production metadata or UI.
- **Fail-closed parsing:** missing, empty, duplicated or ambiguous binding fields, a credit line not of the form `Compiled by …`, a missing successor-relation statement, or a successor equal to the predecessor all throw `LibraryManifestError`. A load-time drift guard also requires the parsed predecessor to equal `LIBRARY_IDENTITY.canonicalName`.
- **Alias relation:** `LIBRARY_NAME_SUCCESSION` = `{ programmeId: jarrod-cobb-typescript-library, predecessor: The Jarrod Cobb TypeScript Library, successor: <parsed>, relation: naming_presentation_successor, preservesProgrammeIdentity: true, erasesHistoricalIdentity: false }`. `lineageAliasNames()` now returns the predecessor only; `Holonaki Library`, `Holonaki` and `Cobi Systems` are returned separately by `researchVocabularyNames()` as unsettled research vocabulary and rendered in their own block.
- **Preserved unchanged:** software id `jarrod-cobb-typescript-library`, contract `JarrodCobbTypeScriptLibrary/v0`, evidence projection filename `THE-JARROD-COBB-TYPESCRIPT-LIBRARY-CS-DOCTORAL-PROVENANCE-CORPUS-2026-08-29.docx`, all Scar Tissue ids and provenance links including `scar.silent-overwrite` → `docs/integration/companions-to-holons-reconciliation-2026-08-29.md`.
- **Files changed:** `src/modules/software/library-manifest.ts`, `src/modules/software/library-presentation.ts`, `src/modules/software/federation.ts` (`displayName` derived from the parsed title), `src/routes/_app.more.software.library.tsx` (heading, credit, meta/OG title via `libraryPageTitle()`, no title literals in source or comments), `src/modules/software/__tests__/library-presentation.test.ts`.
- **Test evidence:** `src/modules/software` 13 files / 169 tests passing, including 23 presentation tests covering parser exactness, fail-closed fixtures, succession semantics, standing separation, federation displayName, corpus filename, evidenceRef resolution and Scar Tissue provenance.

### Correctness pass — 2026-08-29 (final)

- `extractOne` now fails on `matches.length !== 1`; identical duplicate bullets are ambiguous too (regression test duplicates the exact `Credit line` bullet).
- Lineage selector returns `predecessor_programme_name` only; `unsettledResearchVocabulary()` supplies Holonaki Library / Holonaki / Cobi Systems under their own Overview KV.
- `scar.silent-overwrite` regression asserts provenance `source` includes exactly `docs/integration/companions-to-holons-reconciliation-2026-08-29.md`.
- Verified: 19 files / 242 tests passing; unfiltered `tsgo --noEmit -p tsconfig.json` exit 0; `/more/software/library` HTTP 200.
