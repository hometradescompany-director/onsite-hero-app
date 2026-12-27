# Holon Genome — doctrine (v0.1)

Standing: **inspection-only, deterministic, local, simulated.** No storage, no network, no clock,
no randomness, no events on the spine, no authority. Design:
`docs/superpowers/specs/2026-12-20-holon-genome-design.md`.

"Genome" is a generative engineering metaphor — a compact description that can be replayed into
states. It claims no biological equivalence and no observer-independent ontology.

A Holon, in this model, is a bounded locus that can inherit orientation, direct focus into a field,
encounter something, accumulate relationships and continuity, accept/refuse/revise a name, and
return inheritance to the wider whole.

## Invariants

1. **Focus is the first active interaction this model represents; orientation may precede it.**
   An inherited orientation/attractor can exist with focus unallocated. An attractor is not a
   permission (`grantsPermission: false`, after HALO).
2. **Pre-naming is not emptiness and not relationship-free.** Field, orientation, focus, encounters
   and relationship traces all exist without any name.
3. **Naming is an event and a semantic attractor.** It is not automatically irreversible, and it is
   never ownership, authority, consciousness or proof of identity
   (`provesIdentity: false`, `grantsAuthority: false` on every name record).
4. **A name may be accepted, held, revised, layered, relinquished or succeeded,** and its full
   history stays on the record. Nothing is erased.
5. **Recurrence/return does not prove sameness or consciousness.** A return record keeps lineage,
   semantic resonance and asserted sameness as three separate fields. Sameness standing is always
   `unknown`; resonance is never causal evidence; `consciousnessClaim` is always `none`.
6. **Connection, resonance, capability and prominence do not grant authority.** Every relationship
   trace carries `authorityGrant: { kind: "none" }`. Any authority claim is refused; a claim resting
   on the genome's own events is refused as self-authorisation (recursion cannot authorise itself).
7. **A centralised state may temporarily emerge; permanent sovereignty is not inferred or granted.**
   Focus is allocated, moved and released; no state in this model is permanent except the record
   of what happened.
8. **Deterministic, local, inspection-only, no external ontology claim.** Every transition is a pure
   function of its inputs; timestamps are supplied by the caller; `externalOntologyEstablished` is
   always `false`. Projections over a genome (first: Ichinen Sanzen) are interpretive lenses.

## What this module is not

Not a registry, not an agent, not a companion, not the Mythic Senate, not a replacement for
`src/modules/holons` templates or the `src/modules/holonarchy` ledger. It reuses their vocabulary
(`EpistemicStanding`, `RelationshipType`, `AuthorityGrant`, `AbsenceKind`, `InterpretiveRegister`)
and adds no second language for standing or absence.

## Files

- `types.ts` — readonly shapes and discriminated unions.
- `digest.ts` — key-order-independent fingerprint (not cryptographic).
- `engine.ts` — the seven transitions; typed refusals.
- `projection.ts` — projection interface and the Ichinen Sanzen 3,000-coordinate index.
- `fixtures/scenarios.ts`, `replay.ts` — five seeded scenarios with pinned digests and receipts.

Surface: `/atlas/holons` → "Genome lab" (read-only).
