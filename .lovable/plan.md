# Atlas consolidation, library-boundary hardening & extraction-readiness

This is a 22-section constitutional pass. It is too large to land safely in one
turn without either rushing the invariants or silently narrowing your ask. The
plan below keeps the whole scope, splits it into slices that each end green
(tests + typecheck), and starts with the findings that are cheap and blocking.

Nothing here extracts, publishes, deploys, syncs GitHub, changes visibility,
grants runtime authority, or touches A1-A1 standing.

## Findings already established (pre-work inspection)

- **There is no library export surface today.** `.lovable/sources.yaml` does not
  exist. `src/index.ts` does not exist. `package.json` name is
  `tanstack_start_ts` with no `exports` map. This project is a TanStack Start
  app (`template: tanstack_start_ts_2026-05-06`), not a design-system library
  project.
- Consequence for section 1: project visibility is private/unpublished, nothing
  is internet-public, and **no export is currently consumable by any other
  workspace project** — because no library barrel or package surface is
  published at all. `src/atlas/index.ts` is an internal app barrel only.
- Consequence for section 2: curating the boundary is not a *reduction* job, it
  is a *creation* job. Creating `src/index.ts` would be the first time Atlas
  internals become a nameable cross-project API. That is a decision, not a
  cleanup, so it needs your explicit go-ahead before I write it.

## Slice order

### Slice 1 — Report + locks (no behaviour change)
- Write `docs/integration/atlas-consolidation-2026-09-11.md` with the section-1
  visibility/library report, and the section 4 subsystem classification
  (A constitutional / B shared contract / C bounded product / D seed /
  E historical) across the ~60 `src/modules/*` directories plus `src/atlas`,
  `src/contracts`, `src/witness`, `src/cropzero`.
- Add regression tests locking A1-A1 present-and-provisional, the
  Alice/Atlas/A1-A1 perspective model surviving topology change, and the 187
  identities remaining templates.

### Slice 2 — Library boundary (needs your answer, see below)
- If approved: create `src/index.ts` as the curated barrel + `.lovable/sources.yaml`
  agreeing with it, an export classification table
  (public-workspace-contract / internal / deprecated / candidate / unresolved),
  and leak tests proving auth, permissions, Supabase, secrets, Diamond runtime,
  pentest execution, HomeFlow sync, Witness storage, migration mutation and
  Gateway internals cannot enter it.
- If not approved: record the boundary as designed-but-unbuilt, with the deny
  list and classification as inspection data only.

### Slice 3 — Diamond seams
- Index RC-DIAMOND-002 against the runtime-expansion identity, not the bounded
  `diamond` alias.
- Split `historicalReceipts` from `governingReceipts` so the corrected
  `PROM-DIAMOND-2026-09-08` stays historical and leaves the governing set.
- Break deferred-seed circularity: deferred standing must cite independent
  doctrine/decision provenance or read `unresolved_but_guarded`. Guard stays
  derived from canonical standing.

### Slice 4 — HomeFlow single evidence projection
- One canonical projection separating repository identity, GitHub remote,
  Lovable source workspace, deployment embodiment and observed/declared
  standing. Historical "searched, no match" preserved as historical.
- Type-level rule: a Lovable project URL cannot satisfy a Git remote field.
- Standalone + embeddable model made explicit at the Atlas↔HomeFlow seam.

### Slice 5 — Saint Nick receipt semantics
- Separate delivery proof, recipient disposition
  (`accepted | deferred | rejected_with_reason | outstanding | not_applicable`)
  and activation (`pending | activated | failed | not_applicable`).
- Deferred recipient can no longer land in `accepted[]`.
- Acceptance eligibility requires acceptance-decision provenance, fail-closed.
- Three-business fixtures stay `recovered_external_not_mounted`; ingestion
  contract stubbed, no fabricated rows.

### Slice 6 — HolonCore, rehearsal context, observer, vocabulary
- HolonCore v0.1 stays a derived projection; keep identity/parent/founder/
  steward/legal-owner/genealogy distinct.
- Ancestry silence => `status_unknown`, never `never_existed`; no self-parenting
  root; zero capability => zero/unresolved authority; every `*RelationRefs`
  resolves to a canonical relationship record.
- One immutable `RehearsalContext` through every evaluator; Saint Nick audit
  either enters the context or is a clearly separate external section; rename to
  `migration preflight` / `rehearsal_preflight` and defer full post-state
  simulation.
- Observer: separate event subject from epistemic source; `observed` allowed for
  boundary events; retrospective reconstruction not backdated.
- Historical ingestion vocabulary: introduce `recordable` /
  `admissible_as_derived` so it cannot inherit governance `Accepted`.

### Slice 7 — Custody, dry-run honesty, truth ownership, guardian
- Git custody receipt fields (destination commit/tree, source Lovable
  project/commit, timestamp, mechanism, verification outcome); unknown tree =>
  unknown comparison, not diverged; failed event persistence must not advance a
  durable-success timestamp.
- Dry-run reports `planned | unchecked | would_create | would_update`; never
  `already_present` without an actual check.
- Truth ownership: distinguish current / proposed / transfer evidence /
  duplicate; document immutability explicitly. No ownership changes.
- Self-Provenance Guardian stays pure/unwired; reviews carry identity, authority
  basis, timestamp, disposition, provenance ref, independence state; dissent,
  abstention, missing, refusal and conflict remain distinct.

### Slice 8 — Hubs assessment, extraction map, self-hosting, final report
- Hubs: generic operations platform vs sector profile (trades / property /
  facilities / manufacturing / health), assessed only — naming not ratified
  without repository evidence.
- 20-field non-executing extraction-readiness map for Hubs, HomeFlow, Diamond.
- Vendor-neutral self-hosting assessment, separating ordinary web/backend
  runtime from AI inference workloads.
- Final report sections A–I, including explicit no-claims.

## Validation each slice
Focused affected tests, then full Holonarchy, Saint Nick, Software/GitHub-mirror,
Diamond, HomeFlow, boundary tests, and `tsgo --noEmit`. Exact counts reported.
Known pre-existing unrelated failure: cohesion inventory referencing three
missing 2026-08-28 migration files — I will report it, not paper over it.

## Two decisions I need from you

1. **Create the library barrel or not?** No export surface exists today.
   Creating `src/index.ts` + `.lovable/sources.yaml` makes Atlas internals a
   nameable cross-project contract for the first time. I can build it, or record
   the curated boundary as inspection-only design until you want it live.
2. **How many slices this turn?** I can run slices 1–3 now and continue on your
   word, or run straight through 1–8 without stopping. Straight-through is more
   turns of unattended change across constitutional code.
