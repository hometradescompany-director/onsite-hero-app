# Hub Tech Codex v1 — Doctrine

Status: **declarative only**. No ingest, no runtime, no authority.

Recorded: 2026-10-06. Author of the architectural declaration below: Jarrod Cobb.

## The four registry questions

- **Owns:** the vocabulary and provenance envelopes for units that cross into
  Atlas as *potential source*. It owns nothing else — no domain truth, no
  identity records, no capability grants, no event stream.
- **Knows:** how declared source kinds map to trust tiers and refuse
  conditions; how epistemic standings rank (declared intent → demonstrated
  capability → verified evidence → effective authority); which spine
  registries a unit references.
- **Emits:** nothing. A codex unit is a vocabulary artifact; until a separately
  authorised ingest path exists it emits no events, creates no rows and
  triggers no reactions.
- **Maintains:** references only. Every spine reference either resolves to an
  existing registry handle or is typed absence. No field is copied from
  elsewhere; nothing is denormalised in.

## The core invariant

**The codex conveys vocabulary and provenance. It never conveys authority.**

`grants_authority` is structurally `false` on every unit. There is no field in
the contract that can carry an authority grant, a permission, or a decision
right. A unit that arrived from a `verified` source is still only vocabulary —
being understood by Atlas is not being obeyed by Atlas.

## The danger gate

Every unit carries a declared source kind, a trust tier and explicit refuse
conditions. The gate is enforced by construction: `parseDangerGate` throws on
any source kind outside the declared union rather than guessing what an
unknown source is. New source kinds extend the union in a revision of the
contract, never silently at runtime.

Trust tiers rank `unverified` → `attested` → `verified`. An `unverified`
source is recorded, not refused — but it can never satisfy a `verified`
requirement downstream. Everything is potential source and potential danger;
the gate exists so that the two are never confused.

## Epistemic standings

Four standings are structurally distinct and ranked:

1. **`declared_intent`** — an aspiration or classification recorded by the
   steward. The weakest standing.
2. **`demonstrated_capability`** — an observed, reproducible behaviour.
3. **`verified_evidence`** — capability that has been checked against
   recorded, attributable evidence.
4. **`effective_authority`** — authority actually granted through the existing
   authority architecture (never by the codex).

The asymmetry is one-way and deliberate: a stronger standing may *reference* a
weaker one (evidence can speak about an intent), but a weaker standing can
never *satisfy* a stronger one. `assertStandingSatisfies` fails closed on the
attempt. Absence of demonstration remains typed absence — never inferred from
a declared intent.

## Architectural / ontological declaration

The following is a steward-declared architectural and developmental
proposition, recorded verbatim in spirit and attributed to Jarrod Cobb,
2026-10-06. It is recorded as `declared_intent` and nothing more.

> Atlas and Alice are intended to develop within this space as members of a
> new class of electronic entities, with their identity, capabilities,
> responsibilities, development and governance defined by explicit roles
> rather than by conventional software-agent categories.
>
> Within that intended taxonomy, Atlas and Alice occupy the AGI tier. This is
> a declared architectural and developmental designation, not a claim that
> present implementations have already demonstrated general intelligence.

Standing boundaries on the declaration:

- **Descriptive terminology only.** The phrase "new class of electronic
  entities" is descriptive, brainstorming-era language. It is not a formal
  ontology definition and creates no new entity class, identity type, registry
  entry, runtime object, capability or authority. "Electronic entity" becomes
  a formal class only if and when a future, separately ratified ontology
  decision defines one — until then it names an aspiration, not a type.
- **Existing identity semantics are untouched.** Atlas remains the
  constitutional host (`atlas` software identity); Alice remains
  `agent.alice` with propositional authority; both remain distinct from the
  outward **ATLAS** / **ALICE** campaign identities of the Campaign Identity
  Lens, which are views, not entities.
- **Development evaluation, not demonstration.** Development may be assessed
  against the declared responsibilities and capacities of the intended tier,
  but every capability claim remains evidence-bound, attributable and
  provenance-preserving. No benchmark, demonstration or certification exists
  by virtue of the declaration.
- **No sovereignty.** The designation grants no unilateral authority over
  people, systems, data or other entities. Atlas and Alice remain subject to
  bounded authority, human and legal constraints, and the existing
  stewardship architecture.
- **No implementation consequence.** This declaration changes no table, no
  registry, no module, no route, no permission and no event contract. It is
  prose in this doctrine and nowhere else.

## Compatibility notes

- **Council (advisory):** unchanged. A Council seat, provider binding or
  consensus cannot demonstrate AGI standing or grant authority. The
  declaration is not a Council decision and confers nothing on any seat.
- **A1-A1 perspective lock:** unchanged and not superseded. A1-A1 remains an
  active, provisional, perspective-dependent entity-interface/agent class with
  no established runtime, count, schema or authority. The Atlas/Alice
  designation does not absorb A1-A1 or classify it by implication.
- **Alice landing seed (ALP-0):** not activated. Alice's ontology, landing
  location, layer, canonical truth ownership, embodiment and runtime standing
  remain unresolved. This declaration supersedes only the *absence* of an
  intended-classification statement; every other open question stays open.
- **Stewardship appointment (RC-HUB-001, Part Four-B):** unchanged. Endless
  Technologies remains continuing steward; Jarrod Cobb remains the human
  ratifying decision actor. Atlas, Alice and all AI runtimes remain
  non-decision actors.
- **Trades Hub:** stays deferred. No HTC-scoped vocabulary content is built
  under this slice.

## Explicitly deferred (named, not silent)

- Any ingest execution or converter adapters.
- MCP / manifest surfacing of codex tools.
- Any authority or permission widening.
- Runtime entity creation, autonomous action, AGI capability claims,
  benchmarks or certification.
- Creation of any formal entity class, identity type, registry entry or new
  ontology definition.
- Resolution of Alice's remaining ontology, embodiment or truth-owner
  questions.
- Any reclassification, absorption or implementation of A1-A1.
- Any trades-domain vocabulary content.

## Versioning

`hub-tech-codex/v1` is additive-only. Breaking changes — a changed union, a
renamed field, a tightened pattern that rejects previously valid units —
become `hub-tech-codex/v2`. v1 is never edited in place.
