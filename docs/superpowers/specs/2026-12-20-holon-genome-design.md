# Holon Genome — design (v0.1, five-slice root)

Date: 2026-12-20 · Base: `6feb5f1f6e5e7fac7896a80e4194eca22290a4c5` · Draft: Holon Genome — Five-Slice Root
Standing: inspection-only, deterministic, local. Authorised by Jarrod Cobb as an implementation run
(this is the explicit human override the declared `incubation` posture requires for a new module).

"Genome" is a **generative engineering metaphor**: a compact description from which states can be
replayed. It is not a claim of biological equivalence and not a claim about observer-independent
ontology. No grander canonical name is introduced.

## 1. What is user-established doctrine and what is an implementation call

### User-established (Jarrod Cobb, 2026-12-20 brief and prior sessions) — not open for reinterpretation here
- A Holon is a bounded locus that can inherit orientation, direct focus into a field, encounter
  something, accumulate relationships and continuity, accept/refuse/revise a name, and return
  inheritance to the wider whole.
- Focus is the first *active* interaction the model represents; inherited orientation may precede it.
- Pre-naming is not emptiness and not relationship-free.
- Naming is an event and a semantic attractor; it is not automatically irreversible, ownership,
  authority, consciousness or proof of identity. Names can be accepted, held, revised, layered,
  relinquished or succeeded with lineage visible.
- Recurrence/return proves neither sameness nor consciousness.
- Connection, resonance, capability and prominence grant no authority.
- A centralised state may temporarily emerge; permanent sovereignty is neither inferred nor granted.
- The first interpretive projection is Ichinen Sanzen ("3,000 worlds in a moment").
- The surface is a "Genome lab" under `/atlas/holons`, text-first and read-only.

### Implementation calls (made in this run; each is revisable)
- **I-1** Events form a digest chain: every event carries the digest of the state it was applied to.
- **I-2** The digest is a 64-bit non-cryptographic fingerprint (`hg1-` + 16 hex) over the existing
  Witness canonical JSON. It detects accidental divergence and careless forgery; it is **not**
  tamper-proof. (Witness SHA-256 is asynchronous; a synchronous pure engine was preferred.)
- **I-3** "Premature naming" means a name proposed before any encounter exists. The user's doctrine
  says naming too early over-commits; the specific threshold (≥ 1 encounter) is this run's call.
- **I-4** An encounter always leaves one relationship trace, so a pre-naming genome is never
  relationship-free once it has met something.
- **I-5** The naming transition table in §5.
- **I-6** A return closes the genome: later transitions are refused. A successor is a *new* genome
  that may cite the returned one as inherited orientation.
- **I-7** Sameness has exactly two recordable forms — not asserted, or asserted-and-unverified — and
  both carry standing `unknown`. No input can produce "established".
- **I-8** Any authority claim is refused; a claim whose basis is the genome's own id, events or
  orientations is refused under a distinct code (`self_authorisation_refused`).
- **I-9** The projection assigns only the *factor* and *realm* axes from the latest event kind, by a
  declared table. The two world axes are left as typed absence (`status-unknown`), because no
  evaluator exists that could honestly place a state in a world.
- **I-10** The 3,000 arithmetic. The brief writes "ten worlds × ten factors × three realms = 3,000".
  Those three numbers multiply to 300. The traditional Tendai count reaches 3,000 through the mutual
  possession of the ten worlds (10 × 10 = 100) × ten factors × three realms. The projection
  implements the traditional count and names the mutual-possession axis explicitly.

## 2. Goals
1. One inspectable, replayable description of a Holon's generative topology.
2. Typed refusals for every invalid transition; no ordinary refusal throws.
3. Digest stable under key order; exact replay.
4. An interpretive projection that is swappable and labelled as projection.
5. A text-first laboratory that lets a person step through five seeded scenarios.

## 3. Non-goals
- No agents are created, activated or populated. No database, migration, storage, network or events
  on the spine. No free-form AI generation. No publication.
- No change to Mythic Senate / Companions standing, Holon templates, or the holonarchy ledger.

## 4. Anti-goals (things this must never become)
- A source of authority, permission, ownership or canonical identity.
- Evidence that a returning form is the same entity, or that anything here is conscious.
- A claim that reality has the 3,000-world structure.
- A second registry of Holons competing with `src/modules/holons` or `src/modules/holonarchy`.

## 5. Architecture gate (system-architect)
- **Owns:** nothing persistent. Pure functions and five fixtures.
- **Knows:** vocabulary only — `EpistemicStanding`, `RelationshipType`, `AuthorityGrant`,
  `AbsenceKind` (holonarchy); `InterpretiveRegister` (epistemic-middleware); `canonicalJson` (Witness).
- **Emits:** nothing on the spine. Its "events" are in-memory records inside a snapshot.
- **Relationships:** none stored. Spine layer served: Identity/Events/Relationships as a *model* of
  them; it is not a sixth layer and not a registry (it fails the Universal Registry test on purpose).
- **Pressure test:** who benefits? A person inspecting how a Holon lifecycle would behave before any
  agent exists. Orphans: none — every export is consumed by tests or the lab.

Naming transitions (`from → allowed`):

| from | allowed |
| --- | --- |
| proposed | accepted, held, revised, layered, relinquished |
| held | accepted, revised, layered, relinquished |
| revised | accepted, held, revised, layered, relinquished |
| accepted | revised, relinquished, succeeded |
| layered | revised, relinquished, succeeded |
| relinquished | — (lineage stays) |
| succeeded | — (lineage stays) |

`layered` requires another currently accepted name. `succeeded` requires a different proposal that
is currently accepted or layered. `revised` requires a new non-empty name; the old one stays in history.

## 6. Alternatives considered
- **Extend `holonarchy/bounded-identity`** — rejected: that is a projection over observed repository
  subjects; this is a generative model with no observed subject. Vocabulary is reused instead.
- **Extend `halo/simulation`** — rejected: HALO models drift/attractor fields over clusters, not a
  single locus lifecycle. Its rules (attractor ≠ permission, recursion cannot self-authorise) are
  encoded as refusals here.
- **Async SHA-256 chain via Witness** — deferred: stronger, but makes every transition async.
- **Materialise 3,000 coordinate records** — rejected: an index↔coordinate bijection is smaller and
  testable exhaustively.
- **Assign worlds from a hash of the state** — rejected: that would be numerology presented as reading.

## 7. Five slices
1. Doctrine and contract — `DOCTRINE.md`.
2. Typed generative topology — `types.ts`, fixtures.
3. Deterministic engine — `digest.ts`, `engine.ts`.
4. 3,000-world projection — `projection.ts`, `fixtures/scenarios.ts`, `replay.ts`.
5. Text-first laboratory — "Genome lab" tab on `/atlas/holons`.

## 8. Invariants (each has a test)
focus-within-field · orientation-before-focus allowed · pre-naming carries relationships ·
naming revisable with lineage · no authority from any input · recursion cannot self-authorise ·
sameness never established · resonance is not causal evidence · forged digest refused ·
key-order-independent digest · exact replay · no ambient clock/random/network/storage ·
projection never claims external ontology.

## 9. Unknowns (kept open)
- Whether a 64-bit fingerprint is adequate once genomes leave the lab (likely not).
- Whether "one encounter" is the right naming threshold.
- How a successor genome should cite a returned one beyond an inherited orientation.
- Whether world axes can ever be assessed, and by whom.
- How this model relates to live companion/register records — deliberately not wired.
- Behaviour at scale (millions of genomes): untested; nothing here measures it.
