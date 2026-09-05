# Part Four-A audit — bounded-identity vs Atlas doctrine

Inspection only. No files other than this one were touched.

## 1. `never-existed` for every non-Hub `parentHubRef` — SUSPICION CONFIRMED (material)

`src/modules/software/types.ts:11-17` defines six distinct absence kinds, deliberately
separating `never-existed` from `status-unknown` / `not-yet-declared`. Part Four-A uses the
strongest one everywhere:

- `src/modules/holonarchy/bounded-identity/derive.ts:112` — "holds bounded identity without Hub ancestry"
- `src/modules/holonarchy/bounded-identity/derive.ts:141` — note literally says "No Hub ancestry **observed**", typed as `never-existed`

That is non-observation promoted to a positive historical claim. It is unevidenced for exactly the
subjects it is applied to: `alice`, `a1-a1`, `endless-technologies` are `standing: provisional` /
`candidate` with one declared evidence item each and open classification questions
(`src/modules/holonarchy/subjects.ts:33-79`). The reconciliation discriminator already forbids
treating position/absence as establishing evidence
(`src/modules/holonarchy/DOCTRINE.md:29-31`).

Aggravating case: `KIND_FROM_CLASSIFICATION` maps `domain_hub -> hub`
(`derive.ts:79-90`), so `holonCoreFromSubject(htc)` — `htc` is `domain_hub` at
`subjects.ts:81-85` — yields `identityKind: "hub"` **and** `parentHubRef: never-existed`, while the
HubCore path yields a known ref for the same identity. Two derivations of one identity disagree.

Correct form: `status-unknown` (or `not-yet-declared`) unless a canonical source positively
declares no Hub ancestry ever existed.

## 2. `holonCoreFromHubCore()` self-parent — SUSPICION CONFIRMED (material)

`derive.ts:73` sets `parentHubRef: declared(core.hubId, …)` — the Hub is its own `parentHubRef`.
The field is documented as ancestry, not affiliation (`types.ts:82-87`: "Hub ancestry, when and
only when it genuinely exists"), so this is a self-ancestry contradiction, not an intended
affiliation field. It is load-bearing: `harness.ts` `hubcore_behaviour_equivalent` passes only when
`hubProjection.parentHubRef.kind === "known"`, and `receipt.ts:90` advertises "six of seven require
no Hub ancestry" — the seventh's "ancestry" is only self-reference. Either rename the field to an
affiliation/self ref, or give a genuine Hub a typed `never-existed`/`not-applicable` ancestry and
drop the harness's `known` requirement.

## 3. `authorityFromGraph([])` returning `observational` — PARTLY CONFIRMED (representational leak, no privilege consequence)

`derive.ts:39-46` returns `authorityClass: "observational"` with the note "derivation grants none";
`derive.ts:66` and `derive.ts:134` do the same. `observational` is a real, occupied class in the
capability graph (`capabilities.ts:98,120,159,194,314`) and is rendered as a plain token in
`projections.ts:45` and `BoundedIdentityPanel.tsx:121`. So "no capability at all" and "a genuine
observational capability" print identically — a semantic leak in the inspection surface.

Consequence check: nothing in the repo consumes `AuthorityClass` to gate behaviour (all uses are
declarative data or display, per the grep above), so this cannot escalate privilege today. The
secondary defect is worse: `identities.ts:54-57` defines `authorityUnchanged` as "if no capability
refs, then class must be observational" — the assertion validates the module's own default instead
of comparing to the canonical graph, so that column passes tautologically.

Related dead check: `identities.ts:63-64`,
`!PRODUCT_BOUNDARIES.has(id) || id !== "atlas"` is vacuously true for every input (`atlas` is not in
`PRODUCT_BOUNDARIES`, `hard-stops.ts:22-28`), so `productBoundaryPreserved` reports success without
testing anything.

## 4. `HolonCore v0.1` duplicating an earlier primitive — PARTLY CONFIRMED (no silent supersession, but one doctrinal collapse)

No silent supersession: RC-HUB-001 is read, never mutated (`receipt.ts:117-140`), the outcome is
`unresolved`, and `governingState()` keeps the original claim governing. `src/atlas/core.ts` is
untouched.

Genuine overlap: every `HolonCore` field is a subset of the existing `HolonRecord`
(`src/modules/holonarchy/types.ts:129-152`) plus part of `HubCore` (`src/atlas/core.ts:47-68`). It is
a third identity vocabulary over the same sources rather than a generalisation of either.

The material conflict is a collapse, not a duplicate: `mem/doctrine/identity-parentage-stewardship-ownership.md`
requires identity / parent / founder / steward / legal owner to stay separate and never be inferred
from one another, and `HolonRecord` keeps `stewardshipRelations`, `provenanceRelations`,
`legalAssetRelations` distinct. `HolonCore` has a single `stewardship: Field<string>` built by
string-joining `stewardshipRelations` with `" · "` (`derive.ts:63`, `derive.ts:105`), dropping
provenance and legal-asset relations entirely and destroying list structure.

Documentation drift: `src/modules/holonarchy/DOCTRINE.md:48-56` lists the module's files and does
not mention `bounded-identity/`, so module doctrine is now incomplete.

Also non-computed: the `evidenceFor` strings at `receipt.ts:88-93` ("Six of seven…") are hardcoded
prose, not derived from `harness.identities`, so they will not track a change in the identity set.

## 5. Does Part Four-A resolve Part Three's split-brain / hypothetical-state issues? — NO; it bypasses them

Part Three's hypothetical after-states remain labelled and unreconciled
(`rehearsal/types.ts:15,56`; `docs/integration/reconciliation-part-three-rehearsal-2026-09-03.md`).
Part Four-A adds another derived projection layer over the same canonical snapshots, ends
`unresolved`, and leaves `cq.hub-universal` and `mig.hub.generalise` exactly as they were
(`receipt.ts` `contradictionsRemaining`). Nothing is worsened, but no Part Three finding is closed —
the Part Four-A doc should say this rather than implying progress.

## Suspicions explicitly judged false

- Silent supersession of RC-HUB-001 or of `HubCore`: **false**.
- Runtime authority or privilege escalation from item 3: **false** (no consumer of `AuthorityClass`
  gates behaviour).
- Production migration, schema change, event emission or storage introduced by Part Four-A:
  **false** (all derivations are in-memory and discarded).

## If you want these fixed (not done in this pass)

1. `derive.ts` — use `status-unknown` for unobserved Hub ancestry; reserve `never-existed` for
   declared cases.
2. `derive.ts:73` — remove self-parentage, or rename the field to affiliation and adjust
   `harness.ts` and `receipt.ts` wording.
3. `derive.ts` + `types.ts` — represent "no capability" as a typed absence rather than
   `observational`; make `authorityUnchanged` compare against the capability graph.
4. `identities.ts:63-64` — make `productBoundaryPreserved` a real test.
5. `derive.ts` — carry `provenanceRelations` and `legalAssetRelations` through as separate arrays.
6. `DOCTRINE.md` + Part Four-A doc — list `bounded-identity/`, and state plainly that Part Three
   findings remain open.
