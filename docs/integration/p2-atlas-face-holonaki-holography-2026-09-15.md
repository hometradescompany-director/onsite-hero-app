# P2 Atlas Face — Hōlenaki ↔ Holography visual grammar

**Baseline:** `main@6b8f903188d55e159da7203028791eb76ea7ed17`

**Lane intent:** evolve the *face of Atlas* — public door, sign-in, authenticated shell, Atlas Home, spatial renderings, Holons surface and supporting language — so the existing Holon / Holonarchy / Holanaki vocabulary is visually and linguistically complemented by a disciplined holographic research vocabulary.

This is a presentation + representation lane. It must make Atlas feel more coherent and beautiful without inventing a new truth store, new primitive, new registry, new event stream or fake physics certainty.

---

## 1. Research boundary first

### What is established externally

Modern holography is a legitimate active research programme in quantum gravity and quantum information. Relevant established research directions include:

- bulk/boundary duality in AdS/CFT;
- quantum-information descriptions of holographic spacetime;
- entanglement and extremal-surface relations;
- tensor-network models of holography;
- holographic quantum-error-correction models and bulk reconstruction.

Useful background references for design/research vocabulary:

- A. Jahn & J. Eisert (2021), *Holographic tensor network models and quantum error correction: a topical review*, Quantum Science & Technology.
- F. Pastawski, B. Yoshida, D. Harlow & J. Preskill (2015), *Holographic quantum error-correcting codes: toy models for the bulk/boundary correspondence*, JHEP.
- B. Chen, B. Czech & Z. Wang (2021/2022), *Quantum information in holographic duality*, Reports on Progress in Physics.
- T. Takayanagi (2025), *Emergent Holographic Spacetime from Quantum Information*, Physical Review Letters.

These sources justify using **bulk/boundary, reconstruction, entanglement-like relational structure, information-at-an-interface and inside/outside dual representation** as research-informed visual language.

They do **not** establish that the universe is literally a hologram, that Atlas is physically holographic, or that the Atlas-specific `Holograph` hypothesis is proven.

### Atlas-specific research standing

The recent Atlas research hypothesis proposes `Holograph` as something more primitive than particlehood: the smallest physically meaningful, operationally distinguishable causal-information state from which particles, fields, geometry and later macroscopic holons *might* emerge.

That is a **research hypothesis / candidate vocabulary**, not settled physics. The UI may surface it as research standing, but must never silently upgrade it into fact.

### The synthesis this PR should express

Use the following as the design hypothesis, not as a physics theorem:

> **Holonic / Hōlenaki view:** inside → out. A bounded whole maintains identity, relationships and continuity while nesting within larger wholes.
>
> **Holographic view:** outside → in. A boundary or projection carries enough relational information to represent or reconstruct an interior structure.
>
> At the interface, the perspective inverts. The same system can be read as a whole from within and as information on a boundary from without.

This is the useful yin/yang: not two databases, not two realities, but two complementary readings over one reality.

---

## 2. Repository evidence already present

Do not build from a blank page. Search and extend these existing surfaces first.

### Public face

`src/routes/index.tsx`

- already calls Atlas “the living form of the holonarchy”;
- already presents “wholes within wholes” as the core public language;
- already has an ambient field and `SpiralCore`;
- already says relationships before objects and events before state.

This is the strongest current front-door seed for the new visual grammar.

### Sign-in

`src/routes/login.tsx`

- currently presents `Home Trades Co`, `Sign in`, `Tradies and customers`;
- its metadata still says `Sign in to HTC Hub`;
- auth logic and safe redirect behavior are mature and must not be disturbed.

This is the clearest visual/identity mismatch if the login is now the face of Atlas.

### Authenticated shell

`src/components/atlas/AtlasShell.tsx`

- one persistent chrome across Atlas lenses;
- existing glass navigation, primary gradient and glow;
- lenses: Atlas, Map, Hub, Holons;
- mobile/desktop already share one lens set.

This is where the visual language should become persistent but restrained.

### Atlas Home

`src/routes/atlas.index.tsx`

- explicitly says the two current views are representations over one model;
- current views are `spatial` and `operational`;
- observation/liveness is already visible and careful about evidence.

`src/components/atlas/home/AtlasHomeViews.tsx`

- the representation switch never changes truth;
- spatial and operational views share identity/standing.

`src/components/atlas/home/AtlasSpatialStage.tsx`

- already renders declared objects as bodies in depth;
- containment, pan, zoom, selection, luminosity, layers and accessibility already exist;
- layers can hide but never invent.

This is ideal for a holographic complement because the hard spatial semantics already exist. Do not replace this with a second map.

### Holons / Holonarchy

`src/routes/atlas.holons.tsx`

- active Holons lens;
- 187 occupational template identities + evidence-bearing records;
- explicit standing and historical `Companions` lineage.

`src/modules/holonarchy/*`

- inspection-first reconciliation module;
- holon status is earned, not assumed;
- relationships do not grant authority;
- typed absence is already canonical.

### Holanaki / Hōlenaki language

The Software Hub already carries the binding display title:

`A Dictionary for the Holanaki of Computer Science`

The historical programme identity and evidence lineage are deliberately preserved. Existing code also records `Holonaki`/`Holanaki`-family research vocabulary as unsettled rather than silently rewriting it.

**Do not rename historical files, contract ids, evidence ids or the dictionary programme identity in this PR.**

For the face of Atlas, `Hōlenaki` may be introduced as the **presentation form / linguistic layer** requested by the founder, but preserve an explicit alias/succession relation to the current repository spelling rather than performing a silent global replacement. If implementation concludes the macron spelling should become the binding canonical dictionary title, stop and surface that as a separate naming amendment because the current manifest deliberately fails closed on title drift.

### Causality/research standing

`src/modules/software/causality.ts`

Already provides an epistemic chain:

`Event → Observation → Hypothesis → Evidence → Attribution → Confidence`

Use that discipline for any visible physical-science claim. Do not create a parallel scientific truth system.

---

## 3. System Architect gate

### What does this lane own?

**Presentation language and representational grammar only.**

It may own reusable visual components/tokens that express Atlas as nested wholes + boundary projections. It does not own canonical domain state, research truth, Holon identity, auth state, or the dictionary programme identity.

### What does it know?

- existing Atlas identities, standing and relationships;
- Holon/Holonarchy terminology;
- the existing Holanaki dictionary presentation identity;
- research standing for holography/holograph hypotheses;
- theme tokens, reduced-motion preference and current route context.

### What events does it emit?

None required. A visual perspective change is representation, not a state mutation. Do not emit new system events for switching between visual readings.

### What relationships does it maintain?

Only presentation-level vocabulary relationships such as alias/succession/research-standing references. Canonical identity relationships stay where they already live.

### Registry test

No new registry is justified. If a shared vocabulary contract is needed, implement the smallest typed presentation module near existing Atlas presentation/holonarchy/library code. It must reference existing owners rather than becoming a new source of truth.

---

## 4. Core visual grammar

The goal is **not** generic cyberpunk neon or decorative science-fiction wallpaper. It should feel like Atlas learned a deeper visual language from its own architecture.

### A. Holonic interior

Represents the system from inside the bounded whole.

Visual cues:

- nested bodies / rings / shells;
- clear center of identity;
- containment without hierarchy implying authority;
- relational threads between wholes;
- visible standing and evidence at the object itself;
- motion radiating outward when an event changes the body.

Semantic direction: **identity → relationship → consequence**.

### B. Holographic boundary

Represents the same model from the boundary looking inward.

Visual cues:

- thin perimeter / membrane / event horizon style shell, without black-hole literalism;
- luminous boundary points representing attributable information coordinates;
- faint relational arcs or tensor-network-like links;
- interior reconstruction suggested by translucency, not duplicated data;
- the boundary brightens from real observed events/standing, never arbitrary health claims.

Semantic direction: **boundary evidence → relationship → reconstructed interior**.

### C. Inversion at the edge

The edge is where the presentation can visually reverse:

- inside-facing labels become boundary coordinates;
- nested object silhouette becomes an information contour;
- movement can invert direction at the shell;
- the same object ID remains selected before/after inversion;
- no object appears or disappears merely because perspective changes, except existing filter/layer behavior.

### D. Hōlenaki as the language layer

Hōlenaki should become the *lexical connective tissue* of the face, not a wall of invented jargon.

Use it sparingly and consistently:

- Holon: a bounded whole / identity;
- Holonarchy: wholes nested and related across scale;
- Hōlenaki: the typed language/grammar used to name and reason about those structures;
- Holographic: a complementary boundary/projection reading;
- Holograph: research-hypothesis term only where research standing is explicit.

Plain-English copy remains alongside specialist terms. A new user must never need the dictionary just to sign in.

---

## 5. Required implementation surfaces

### Surface 1 — `/` public Atlas door

Refine rather than replace the current page.

- keep `Atlas — the living form of the holonarchy` lineage;
- add a subtle Hōlenaki ↔ holographic visual motif behind/around `SpiralCore`;
- introduce a concise line explaining the complementary readings, e.g. “whole from within · boundary from without · one continuity”;
- retain current truth-language: identity, event, relationship, evidence;
- do not turn the public page into a quantum-gravity manifesto;
- maintain fast first paint and no heavy 3D dependency.

### Surface 2 — `/login`

This becomes recognisably **Atlas**, not merely an HTC form.

Keep all auth, redirect and security logic unchanged.

Presentation direction:

- Atlas wordmark/identity above the form;
- subtle nested/boundary field around the card;
- optional secondary lineage such as `Endless Technologies · Atlas` rather than replacing account semantics;
- role-neutral copy because both staff and customer identities may pass through the same auth route;
- visually connect the login card to the same field visible on `/` and inside Atlas;
- metadata should no longer describe the route only as `HTC Hub` if Atlas is the actual front door, while preserving any product-specific downstream routing.

### Surface 3 — persistent `AtlasShell`

Add a restrained persistent field treatment that does not steal attention from work.

- shared visual grammar for top rail/mobile bottom rail;
- active selection can appear as a bounded holon with a subtle boundary trace rather than merely a glowing pill;
- preserve existing labels and route semantics;
- add accessible tooltip/glossary affordance for specialist terms rather than bloating navigation;
- no expensive continuous animation.

### Surface 4 — Atlas Home representation

Preserve `AtlasHomeModel` as the one model.

Preferred direction: add a **representation-only Holographic reading** of the existing spatial stage, or a reversible `Holonic ↔ Holographic` perspective inside the spatial view.

Do not create a second map/model.

If implemented as a third `view`, extending `view: spatial | operational | holographic` is acceptable only if:

- it reads the same object IDs, standing, sources and attention state;
- switching perspective changes no authority or persisted domain truth;
- search schema/tests are updated;
- return-path continuity remains intact.

If implemented as a perspective toggle inside `spatial`, that is also acceptable and may be lower risk.

**Builder should choose after inspecting current tests and route contracts.**

### Surface 5 — `AtlasSpatialStage`

This is the visual heart of the work.

Extend the existing stage rather than replacing it.

- holonic perspective: preserve current bodies-in-depth and containment;
- holographic perspective: render boundary contours / information points / relational reconstruction from the same `SpatialBody` data;
- use current luminosity and signal sources to drive emphasis, not invented random pulses;
- selection, pan/zoom, keyboard navigation, layer filtering and inspector must survive both perspectives;
- the same object must remain selected across perspective inversion;
- screen-reader text must describe semantic state, not the decorative effect.

### Surface 6 — `/atlas/holons`

The Holons page should visibly belong to the same language family.

- keep `Holons` as the active identity-lens name;
- make the relationship to Hōlenaki legible in subtitle/help text, e.g. Holons are named/typed through the Hōlenaki language layer;
- use boundary/whole motifs on cards and the registry/hall transition;
- do not imply the 187 templates are autonomous agents;
- do not erase the `Companions` lineage.

### Surface 7 — Software Hub / Dictionary touchpoint

Do not rename the dictionary blindly.

Add a small, typed presentation relationship from the Atlas face to the existing `A Dictionary for the Holanaki of Computer Science` surface so users can move from term → definition/provenance.

If `Hōlenaki` is rendered with a macron in the face, register the spelling relation explicitly in presentation metadata/tests. Keep the current binding manifest authoritative unless a separate amendment is made.

### Surface 8 — research standing

Where the UI references physical holography or `Holograph`, provide a compact research-standing affordance:

- `established research field` for holographic duality/quantum-information holography generally;
- `Atlas hypothesis` / `candidate` for the Holograph primitive claim;
- link into existing causality/research surfaces rather than inventing another research registry.

---

## 6. Suggested reusable components

Only add these if search proves there is no existing equivalent.

Possible shapes:

- `AtlasField` — low-cost CSS/SVG ambient nested/boundary field used by public/login/shell.
- `HolonBoundaryGlyph` — small visual mark that can render interior vs boundary perspective.
- `AtlasPerspectiveToggle` — representation-only Holonic/Holographic control if the existing view switch is not the better owner.
- `AtlasLexiconTerm` — accessible specialist-term label with plain-English gloss + provenance/standing.

Names are suggestions, not mandates. Extend existing components if they already own the responsibility.

---

## 7. Aesthetic constraints

Aim for **quietly extraordinary**, not noisy.

- use existing theme tokens first;
- dark and light mode both must work;
- glass, depth, translucency and thin luminous boundaries can deepen;
- keep typography readable and calm;
- no stock imagery dependency;
- no heavy WebGL requirement for the core experience;
- avoid constant particle storms or decorative motion with no state meaning;
- honor `prefers-reduced-motion`;
- no color-only semantics;
- preserve one-handed/mobile tap targets already covered by Holons tests;
- visual effects must degrade cleanly on low-power devices.

A useful visual test: if every label were temporarily hidden, the page should still read as **nested whole ↔ boundary projection**, not as a generic dashboard.

---

## 8. Language rules

### Keep

- Atlas
- Holon
- Holons
- Holonarchy
- Hubs
- Identity · Events · Relationships · Evidence · Stewardship
- typed absence / standing language
- historical `Companions` as lineage where already required
- `A Dictionary for the Holanaki of Computer Science` as current binding programme title unless separately amended

### Introduce carefully

- Hōlenaki as the face-level linguistic/presentation term, with explicit relationship to the repository’s current spelling;
- holographic / boundary / reconstruction language as a representational lens;
- Holograph only with research-hypothesis standing visible.

### Do not claim

- Atlas proves the holographic principle;
- the universe is established to be a hologram;
- Holograph is experimentally established;
- Holonarchy and physical holography are scientifically identical;
- a UI visual analogy is evidence for a physics hypothesis.

---

## 9. Tests / acceptance criteria

### Identity + provenance

1. historical Holon/Companion lineage remains searchable and intact;
2. existing Holanaki dictionary programme identity is not silently rewritten;
3. Hōlenaki presentation spelling, if used, has an explicit alias/presentation relation and tests;
4. Holograph research claims remain candidate/hypothesis, never `validated` by UI presence.

### Representation

5. any Holonic/Holographic perspective reads the same canonical object IDs;
6. perspective switching changes representation only;
7. selection survives inversion/perspective switch where technically possible;
8. filters/layers remain fail-closed and never invent bodies;
9. no second spatial model/store is created.

### Auth / routing

10. login success/failure, Google auth, safe `next`, staff/customer/researcher routing remain unchanged;
11. public `/` CTA behavior remains green;
12. `/atlas`, `/atlas/holons`, Map/Hub routes remain reachable and existing route aliases stay valid.

### Accessibility

13. keyboard navigation of `AtlasSpatialStage` still works;
14. reduced motion disables nonessential inversion/field animation;
15. specialist terms expose plain-English accessible descriptions;
16. contrast/a11y suites stay green;
17. mobile tap-target tests remain green.

### Performance

18. no heavyweight rendering dependency is added without measured justification;
19. public/login first paint does not wait on Atlas live registry data;
20. decorative field effects do not create a persistent high-frequency render loop.

### Build evidence

21. typecheck clean;
22. focused public-entry/sign-in/Atlas Home/Holons tests green;
23. existing architecture/holonarchy tests green;
24. screenshots or deterministic visual-test evidence supplied for public door, login, Atlas Home Holonic perspective, Atlas Home Holographic perspective and Holons on desktop + mobile.

---

## 10. Scope exclusions

- no database migration;
- no auth model changes;
- no new primitive;
- no new Holon registry;
- no new physics/research truth registry;
- no new event stream;
- no replacement of Witness/Temporal/Capability/Interaction PR work;
- no merge of PR #16–#20 into this branch;
- no destructive global terminology replacement;
- no claim that visual unification settles the Holograph thesis.

---

## 11. Review output expected

Leave this PR open after the first implementation pass.

Report:

- exact UI surfaces and reusable components changed;
- vocabulary mapping actually implemented;
- whether Hōlenaki remained a presentation alias or requires a separate binding naming amendment;
- whether Holographic became a third Atlas Home view or a perspective within Spatial, and why;
- screenshots/visual evidence;
- accessibility/performance results;
- tests/typecheck;
- any conflicts with PRs #16–#20;
- any place where a visual metaphor attempted to outrun evidence or authority and was deliberately refused.
