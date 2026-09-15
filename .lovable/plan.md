# Reconciliation pass — Atlas vs the Compass-era lineage

Investigation only. Nothing below has been changed. The output of the next turn
would be declarations, records and tests — no data migration, no deletions, no
renames of existing identities.

## 1. What exists, and where ownership actually sits

Atlas holds one account-level topology registry: `src/modules/software/federation.ts`
(contract `src/contracts/product-federation/v0`, surface `/more/software/federation`,
invariants pinned by `src/modules/software/__tests__/federation-registry.test.ts`).
It declares **13 software identities across 9 Lovable projects**.

The workspace actually contains **Atlas plus 12 other projects**:

| Workspace project | Federation registry | Ownership today |
| --- | --- | --- |
| Home Flow AI, Alice's Chess Companion, World Weaver, Mythic Companions, Atlas Harmony Hub, Founder's Compass | declared, ids match | product / historical / prototype as recorded |
| Reaction Studio (`c649fc5e`) | declared as **"Reaction Canvas"** | same id, display name drifted |
| Skills Foundry — Plugins, Web Hooks & Connectors (`7560b936`) | declared as **"Hub Architect Helper"**, `tooling` | same id, name and apparent scope drifted |
| Diamond Shield Suite (`bec95c8f`) | `diamond-security-suite` records `lovableProjectId: never-existed` | **the project now exists**; the registry says it does not |
| Causal Trajectory (`a722b468`, published) | **absent** | unclassified |
| Alice Compass (`f9506b3e`) | **absent** | unclassified |
| Alice's Compass (`a11ac23f`) | **absent** | unclassified |

Both Compass presentation projects are pure front ends: TanStack routes plus a
`src/content/*.ts` declaration layer, a local `src/design-system`, **no Supabase,
no migrations, no server functions**. They own no domain truth. `Alice's Compass`
(891 files, 8 content files, explore/timeline/tour/evidence/deep-dive routes) is
the earlier generation; `Alice Compass` (899 files) is the successor with a
per-system route set (`atlas`, `a1a1`, `diamond`, `campaign-1`, `media-forge`,
`tradie`, `customer`, `research`, `lens`).

Founder's Compass is a different thing again — an operator cockpit, already
declared `standalone_only`, host-side `AtlasSnapshotAdapter/v1` producer exists,
no consumer observed.

## 2. Contradictions and drift

Evidence-backed, from reading the snapshots against Atlas's own records:

1. **Registry undercount.** Three workspace projects have no federation
   declaration at all. Absence here is currently silent, not typed.
2. **Diamond contradiction.** `diamond-security-suite` claims
   `never-existed` / `declared_planned`, but `Diamond Shield Suite` (`bec95c8f`)
   is a real project. The declared-planned record and the deferred-seed posture
   are now factually stale.
3. **Display-name drift.** "Reaction Canvas" → Reaction Studio;
   "Hub Architect Helper" → Skills Foundry. Same ids, so this is a naming
   reconciliation, not a new identity.
4. **Status inflation in Compass content.** `Alice's Compass/src/content/map.ts`
   publishes `Property Hubs — Campaign 1 — BUILT` and `Tradie Onboarding — BUILT`.
   Atlas project knowledge says Property Hubs must not be created; no such
   Atlas-side implementation exists. Compass also marks the **Stewardship**
   spine pillar `PLANNED` while the other four are `BUILT` — the spine is stated
   as permanent in Atlas.
5. **Terminology divergence.** Compass names "Media Forge / Campaign 2" and
   "Campaign 3 / Research"; Atlas names World Weaver / Forge and has no campaign
   numbering registry. Neither vocabulary should be erased; they need mapping.
6. **Two live Compass generations.** Both are published surfaces of the same
   narrative with different topologies — a duplicate-truth risk for outward
   claims, not for domain data.

## 3. Safely reusable

- The Compass **status vocabulary** (`LIVE / BUILT / DEMONSTRATED / PLANNED /
  RESEARCH / VISION`, each with a written meaning) is a clean, honest maturity
  ladder and maps onto Atlas edge/embodiment states.
- The Compass **content-as-declaration** shape (`systems.ts`, `capabilities.ts`,
  `map.ts`, `timeline.ts`) is already the same pattern Atlas uses in
  `src/modules/software` and `src/atlas/manifest.ts`.
- `Alice Compass` node/edge topology is a usable **outward projection** of the
  federation registry — as a rendered lens, never as a second source.
- Both are salvage-safe because they hold no database and no authority.

## 4. What needs repair

- Federation registry: add the three missing identities, correct the Diamond
  Shield Suite id, record both display-name changes as `supersedes` entries.
- `federation-registry.test.ts` currently asserts exactly nine projects and
  asserts Diamond's id is `unknown`; both pins must move with the evidence.
- Compass-era claims that outrank reality (Property Hubs BUILT, Stewardship
  PLANNED) need correction **at the source of the claim**, with the prior claim
  preserved as superseded.
- `docs/integration/deferred-seed-register-2026-09-08.md` and the Diamond
  reconciliation receipt need an append-only corrective entry, not a rewrite.

## 5. Untouched / deferred

- Domain data: no customer, property, fixture, migration or ledger work. The
  held TestBrush reconciliation stays held.
- HomeFlow, Alice Chess, World Weaver, Founder's Compass internals — sovereign.
- Diamond runtime authority: recognising that a project exists grants it
  nothing. `seed.diamond-runtime-expansion` stays deferred.
- No GitHub push in the reconciliation turn (the baseline was just aligned;
  pushing is a separate authorised act).
- Property Hubs still not created.

## 6. True replacement candidates

**None.** No Compass project is architecturally unrecoverable.

- `Alice's Compass` (`a11ac23f`) is the only genuine candidate for
  *supersession* — its successor `Alice Compass` covers the same ground with a
  better topology. Recommended treatment: classify it `historical_artifact` /
  `historical` with lineage pointing at `f9506b3e`, exactly as Atlas Harmony Hub
  is handled. Preserved, not replaced, not deleted.
- The Compass duplication is a **claim** problem, not a code problem; the fix is
  one canonical outward claim source, not a rewrite.

## 7. Cleanest reconciliation order

1. Record the pre-write architecture gate answers (owns / knows / emits /
   relates) in the receipt — this pass adds declarations to an existing
   registry, so the answer is "extend, own nothing new".
2. Extend `federation.ts` with `alice-compass`, `alice-compass-legacy` and
   `causal-trajectory`; correct `diamond-security-suite`'s project id; add
   display-name `supersedes` notes for Reaction Studio and Skills Foundry.
3. Update `federation-registry.test.ts` pins (project count, Diamond id) and add
   cases: legacy Compass is `historical`, Compass projects own no domain truth,
   recognition grants no authority.
4. Add a maturity-status mapping (Compass vocabulary → federation edge states)
   as a pure function beside the registry, so outward claims derive from the
   registry instead of being re-typed.
5. Append corrective entries to the deferred-seed register and the Diamond
   reconciliation receipt.
6. Write `docs/integration/compass-lineage-reconciliation-2026-09-15.md`:
   evidence, contradictions, salvage, typed absences, rollback.
7. Run the focused software/federation suite plus typecheck. Stop. GitHub push
   and any Compass-side edit remain separate authorisations.

## Technical notes

- Snapshots read this turn: `Alice Compass` commit `48971918`, `Alice's Compass`
  commit `91bc23a9`, read-only, under `/tmp/cross-project`.
- Unknowns left typed rather than guessed: Causal Trajectory's classification
  (published, not inspected this turn); whether Skills Foundry is still
  `tooling` or has grown into a product; whether Diamond Shield Suite contains
  runtime capability or is a shell.
- Identity → Event → Transformation → Evidence → Outcome is preserved: no
  identity is renamed in place, every correction carries `supersedes`, and every
  absence stays typed rather than silently filled.
