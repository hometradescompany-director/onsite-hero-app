# Eyes — doctrine

Eyes is the intelligence, provenance and learning layer that sits *beside*
software the business already runs. Chippy is its face.

## What Eyes is

An **observation-first, read-only** layer. It watches authorised sources,
records what it saw and how it knows, runs eight analyst lenses over that one
shared evidence base, and shows an operator what it knows, what it does not
know, and why.

## What Eyes is not

- Not an automation layer. It has no write authority over any source system.
- Not a source of truth. Every statement points back at the observation
  underneath it. Remove the evidence and the statement disappears with it.
- Not a replacement for the systems it watches. Those systems keep authority
  over their own operational state.
- Not a set of agents. The lenses are readings, not actors: no memory of their
  own, no private data, no ability to act, no authority.

## The read-only invariant

`ObservationAdapter/v1` contains no write verb. Not `update`, not `submit`, not
`click`. V0 cannot mutate a foreign system because the type it speaks through
offers no way to express the request. `defineAdapter()` uses excess-property
checking so an adapter that adds one is a compile error, and
`adapterMutationMembers()` re-checks at runtime.

Any future write capability is a **new contract version** behind a new
capability, a new authorisation basis, and a human approval — never a quiet
addition to v1.

## Authorised observation only

`ObservationMethod` is a closed union of authorised methods: official APIs,
webhooks, exports the operator handed over, accessibility trees in a session
the operator is already in, files the user chose, manual annotation, synthetic
fixtures. Covert capture, credential replay, auth bypass and scraping against
access controls are not members of that union, so a conforming adapter cannot
declare them.

Every adapter states its authorisation basis, what the grant excludes, its
known limitations, and what it deliberately never collects.

## No personal data

`assertNoPii()` refuses observations carrying names, contact details,
addresses, coordinates, identifiers or credentials — refuses, rather than
silently stripping, because a refusal is itself evidence. Cross-boundary
references are pseudonymous.

## Epistemic standing

Eyes reuses Atlas's existing standing models rather than inventing a ninth one.
Its five-value vocabulary — `observed`, `derived`, `asserted`, `inferred`,
`unknown` — maps totally onto `research_epistemic_class` and
`ProvenanceConfidence`. Where a mapping is ambiguous it maps *down*.

Three rules are enforced in `sealLensResult()` so no lens can opt out:

1. A statement is capped at the weakest evidence it cites.
2. A conclusion is never `observed` — Eyes computed it, it did not see it.
3. No evidence means `unknown` with null confidence. Absence is never promoted
   to a finding.

Absence is typed, never silent, reusing the C17 `AbsenceKind` union.

## The double-down rule

Let **T** be the time from a source's first observation to the moment its
evidence first became sufficient. Eyes may not surface an *unsolicited*
recommendation until **2T** has elapsed — it must watch for as long after
believing it understood as it watched before.

The gate reads **time and evidence weight only**. It never reads confidence, so
a lens cannot talk its way past it by asserting a high number.

A locked recommendation is **not hidden**. It is returned, visible, with its
evidence, labelled `locked` plus the reason and the moment it becomes eligible.
Suppression would be its own epistemic failure. And the gate never blocks a
*requested* answer: asked directly, Eyes describes what it sees and says
plainly that it has not watched long enough to advise.

Sufficiency reuses the Fruit Maturity reading in `epistemic-middleware`, not a
second ladder.

## Boundaries Eyes must not cross

- **Reconciliation reports disagreement; it never picks a winner.** Choosing
  would make Eyes the authority over data it does not own.
- **The permissions lens never proposes widening access.** Reporting a pattern
  is not proposing a grant.
- **The timing lens groups by step, never by person.** It measures where work
  waits, not how fast anyone is.

## Storage

V0 holds observations in memory for the session and persists nothing. That is
deliberate: with only a synthetic adapter there is nothing durable worth
keeping, and an empty `eyes_*` table family would be an orphan. When the first
real adapter is authorised, observations, lens results and recommendations get
their own registry — with event emission, provenance and RLS — rather than
being appended to any existing operational table.

## Developmental provenance

Entries use the fixed block in
[`provenance-template.md`](./provenance-template.md) and are checked by
`bun run test:eyes-provenance`.

Index:

- [2026-08-27/28 — Parallel floating-overlay provenance](#2026-082728--parallel-floating-overlay-provenance)

### 2026-08-27/28 — Parallel floating-overlay provenance

- **Established:** During the same broad implementation window that produced
  Chippy as a floating/dockable Eyes overlay in `AppShell`
  (`cc6589ac4ce68cfdc0a35396711587275d96fb9e`), the user's Samsung keyboard
  unexpectedly entered a floating overlay presentation. A screenshot supplied
  on 2026-08-28 showed the keyboard floating over the Facebook composer rather
  than docking and resizing the app.
- **User-reported:** The keyboard mode change was not deliberately selected. The
  user reports a brief visible glitch (a rapid “dip dip dip”/flash) shortly
  before the overlay appeared. The phone rebooted overnight for a software
  update, and the keyboard remained in floating mode after reboot.
- **Not established:** Any causal relationship between the phone behaviour and
  Atlas development, or between the software update and the original mode
  change. The parallel is recorded as contextual resonance, not technical
  causation.
- **Status:** Contextual developmental provenance only. Not architecture
  doctrine, not a feature requirement, not evidence of anomalous causation.
