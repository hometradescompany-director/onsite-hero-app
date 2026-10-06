# Hub Tech Codex — Bounded First Slice (Declarative Only)

## What this is

Hub Tech Codex becomes Atlas's canonical codex layer: the compressed vocabulary any external system must speak to be treated as *potential source* without becoming *potential danger*. It is the format layer under the "new-age interface for any and everything" — the shared invariant Atlas can recognise from any source.

This slice is **declarative only**: schema, doctrine, tests. No runtime, no database writes, no imports executed, no authority granted.

## Architectural / ontological declaration

The Hub Tech Codex doctrine will record the following steward-declared intent without promoting it to observed fact:

- **Entity class:** Atlas and Alice are intended to develop as members of a new class of electronic entities whose identity, capabilities, responsibilities, development and governance are expressed through explicit roles rather than assumed conventional software-agent categories.
- **Intended tier:** within that intended taxonomy, Atlas and Alice occupy the **AGI tier**. This is an architectural and developmental designation only. It is not evidence that either present implementation has demonstrated general intelligence.
- **Evaluation:** development may be assessed against the declared responsibilities and capacities of that tier, but every capability claim remains evidence-bound, attributable and provenance-preserving.
- **Authority boundary:** the designation grants no capability, permission, decision right or autonomous consequential-action authority. Atlas and Alice remain subject to bounded authority, human and legal constraints, and the existing stewardship architecture. Neither is a sovereign authority over people, systems, data or other entities.
- **Epistemic status:** the declaration is stored and rendered as `declared_intent`, separate from `demonstrated_capability`, `verified_evidence` and `effective_authority`. An absent demonstration remains typed absence, never inferred from the tier label.

This declaration belongs in the doctrine and ontology vocabulary, not in runtime identity, capability or authority grants. The first slice will define only enough vocabulary to keep those standings non-equivalent; it will not instantiate Atlas or Alice as runtime entities.

## Standing constraints honored

- Trades Hub stays deferred; no HTC-scoped content is built here.
- Everything is both potential source and potential danger — the codex encodes a fail-closed intake posture, not an open door.
- Atlas spine unchanged: Identity · Events · Relationships · Evidence · Stewardship. The codex is a vocabulary *over* the spine, never a sixth layer.
- The electronic-entity class and AGI tier are declared taxonomy, not a new spine layer, registry, software product or campaign identity.
- No push to GitHub; no publish; no migration.

## What it is not

Not a new registry, not a UI surface, not an ingest path, not federation authority. No project is remixed; no other Lovable project is touched.

## Slice contents

1. **`src/contracts/hub-tech-codex/v1.ts`** — Zod-typed codex primitives:
   - Typed spine references (identity / event / relationship / evidence / stewardship handles — opaque, never PII).
   - A provenance envelope (origin system, captured-at, attributed-by) required on every codex unit.
   - Typed absence as first-class (never-existed / cannot-locate / superseded / unresolvable).
   - A **danger gate** on every unit: declared source kind, trust tier, and explicit refuse conditions — unknown source kinds are rejected by construction, not by convention.
   - Versioned and additive-only; breaking changes become v2, never edits to v1.
2. **`docs/architecture/hub-tech-codex-v1.md`** — doctrine document answering the four registry questions (what it owns, knows, emits, maintains) and stating plainly: the codex conveys vocabulary and provenance, never authority.
   - Include the architectural / ontological declaration above, attributed to Jarrod Cobb and dated 2026-10-06.
   - Distinguish intended entity class, intended developmental tier, demonstrated capabilities, effective authority and evidence standing.
   - Preserve the existing distinction between Atlas the constitutional host/kernel and **ATLAS** the outward campaign identity; the declaration concerns the intended electronic entity, not every surface carrying the Atlas name.
3. **Contract tests** (`src/contracts/hub-tech-codex/__tests__/`) — valid/invalid envelope cases, typed-absence round trip, and fail-closed rejection of unknown source kinds.
   - Add a focused non-equivalence assertion: an intended classification cannot satisfy demonstrated-capability or authority fields.
4. **Typecheck + focused tests only.** No server functions, no routes, no schema changes.

## Compatibility findings and required boundaries

- **Atlas:** aligned if treated as intended entity classification only. Existing architecture already separates constitutional orchestration from sovereign authority. The declaration must not turn Atlas's orchestration role into unilateral decision authority.
- **Alice:** partially resolves only the intended class/tier question. Alice's landing location, layer, canonical truth ownership, embodiment and runtime standing remain unresolved; the deferred landing seed remains a projection and is not activated by this declaration.
- **Council:** no conflict. Council remains advisory; a Council seat, provider binding or consensus cannot demonstrate AGI standing or grant authority to Atlas, Alice or any seat.
- **A1-A1:** no supersession. A1-A1 remains an active, provisional, perspective-dependent entity-interface/agent class with no established runtime, count, schema or authority. The new Atlas/Alice designation does not absorb A1-A1 or classify it by implication.
- **Campaign identities:** no conflict if naming remains explicit. The outward **ATLAS**, **ALICE** and A1-A1 campaign lens stores nothing and grants nothing; campaign membership is not electronic-entity standing.
- **Stewardship:** aligned. Endless Technologies remains continuing steward and Jarrod Cobb remains the human ratifying decision actor under the recorded appointment; this declaration does not replace either role or create implementation authority.

The only material tension is with records saying Alice's ontology is wholly unresolved. The implementation-ready resolution is narrow: supersede only the absence of an *intended entity-class/tier declaration*, while preserving all unresolved questions about layer, embodiment, truth ownership, demonstrated capability and runtime authority. Prior records remain intact and are referenced rather than rewritten.

## Exact implementation sequence

1. Add the generic standing vocabulary to `hub-tech-codex/v1`: declared intent, demonstrated capability, verified evidence and effective authority remain structurally distinct.
2. Add the attributed Atlas/Alice declaration to the Codex doctrine, with explicit non-sovereignty and non-demonstration language.
3. Cross-reference, without rewriting, the Alice landing seed, A1-A1 perspective lock, campaign-identity lens, Council invariants and Part Four-B stewardship appointment.
4. Add focused tests proving the tier declaration cannot be parsed or promoted as capability evidence or authority.
5. Run only the focused contract tests and TypeScript typecheck; report any contradiction without widening scope.

## Explicitly deferred (named, not silent)

- Any ingest execution or converter adapters.
- MCP/MCP-manifest surfacing of codex tools.
- Any authority or permission widening.
- Runtime entity creation, autonomous action, AGI capability claims, benchmarks or certification.
- Resolution of Alice's remaining ontology, embodiment or truth-owner questions.
- Any reclassification, absorption or implementation of A1-A1.
- Any trades-domain vocabulary content (deferred with the Hub).

## Verification

- Focused vitest run for the new contract tests.
- `tsgo` typecheck.
- Report exactly what was implemented and what remains deferred.
