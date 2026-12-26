# Saint Nick Protocol

Status: **candidate** (Policy layer). Not ratified. Nothing here is a new primitive.

Run exception: Jarrod Cobb ratified this doctrine for **sn.2026.12.24 only**
on 26 December 2026. Apache-2.0 governs that run's drafted gift text.
This does not ratify the doctrine generally or grant recipient authority.

## Statement

When an accepted development has consequences across a substantial portion of
Atlas, it may be packaged as a Saint Nick distribution.

The development is translated into recipient-appropriate gifts and delivered
through the hierarchy without requiring every system to independently
rediscover, reinterpret, or manually import the change.

Saint Nick does not replace local authority. Each recipient receives only the
portion it is permitted and capable of accepting.

## Why the last sentence is load-bearing

Santa does not kick every door in and replace the furniture.

- A registry may receive a new schema.
- A planning organ may receive a new decision rule.
- A slow arrival system may receive only a migration marker.

Delivery is scoped by capability and permission, not by the importance of the
change. An intrusive gift delivered to a recipient that cannot hold it is not
propagation — it is damage.

## Required properties of a distribution

- **Recipient-specific payloads.** No expectation that every recipient receives
  an identical object.
- **Proof of delivery.** Supplied by the recipient, never assumed by the sender.
- **Deferred opening** for sleeping systems.
- **Exclusion lists** for incompatible or unsafe recipients.
- **A complete manifest** of what was distributed and what was withheld, with a
  stated reason for every withholding. Silence is not an acceptable outcome.

## Constitutional position

Projection over Event + Capability + Relationship + Provenance. A distribution
regenerates entirely from: what was accepted (Event), who may hold it
(Capability), who is downstream of it (Relationship), and where it came from
(Provenance). It introduces no ninth primitive and no sixth pillar.

Saint Nick is not autonomous. `planDistribution` proposes; a steward delivers;
the recipient proves receipt or declines. Declining is a first-class outcome,
not a failure.

## Implementation

`src/modules/saint-nick` — pure, declarative, no tables, no routes, no events.

- `planDistribution(development, recipients)` → manifest of gifts + withheld facets
- `reconcileDelivery(manifest, receipts)` → ledger; complete only when every owed
  recipient has reported
- `withheldByReason(manifest)` → audit view of everything deliberately not sent

## Developmental provenance

2026-08-06 — Recorded from a steward proposition. Replaces nothing. Named the
gap between "a development is accepted" and "every downstream system somehow
finds out", which was previously handled by rediscovery and manual import.

## Eligibility (the promotion boundary)

Discovery → Candidate → Tested → **Accepted** → Saint Nick Eligible → Packaged →
Distributed → Reconciled.

Only an *accepted* development boards the sleigh. Exploratory ideas, speculative
doctrine, half-tested code and exciting midnight revelations stay in incubation.

A development becomes Saint Nick eligible when its accepted consequences cross
multiple Atlas organs, affect multiple speeds of system, or require coordinated
propagation to preserve continuity. Eligibility is not a file count: a one-line
doctrine amendment qualifies if it alters identity, permissions, auditability,
provenance or downstream interpretation everywhere.

## The sealed package

`SaintNickDistribution` freezes the plan before the passage: originating
development, acceptance authority, doctrine basis, affected domains, recipient
manifest, gift variants, dependency requirements, activation conditions,
delivery window, verification rules, rollback package, exception registry and
continuity record.

The exception registry is derived from the manifest, never hand-kept — every
excluded recipient and every withheld facet is named with its reason.

## Lifecycle

1. **The List** — every potentially affected identity (`planDistribution`).
2. **Naughty-or-Nice** — compatibility, permissions, readiness, risk, exclusions.
3. **Workshop Packaging** — recipient-specific gift variants.
4. **Sleigh Manifest** — `sealDistribution` freezes plan, deps, rollback.
5. **Midnight Passage** — bounded window (`windowState`).
6. **Opening** — recipients validate and activate when locally safe.
7. **Morning Reconciliation** — `reconcileDelivery`.
8. **Thank-You Ledger** — `thankYouLedger`: what changed, where, when, why,
   under whose authority. Divergence is recorded, not hidden.

## The chimney

Child systems (Home Flow and siblings) expose a receiving boundary, not an open
wall: `inspect-manifest`, `validate-gift`, `accept`, `defer`,
`reject-with-reason`, `activate`, `report-state`. Delivery never implies forced
activation. Declining, within a lawful boundary and with a stated reason, is a
valid outcome.

## Wisdom distribution (2026-08-28)

`lib/wisdom.ts` adapts the machinery to Holon template identities. A
`WisdomPackage` is a set of facets, each with a form (projection / summary /
question_set / source_bundle), an epistemic standing, source refs,
uncertainties and contradictions. `holonRecipient` projects a template as a
recipient whose capabilities are *relationship* facts (`receive:knowledge`,
`sector:*`) — it refuses any capability matching advise/act/converse/delegate/
authority. Every gift kind is `notification`. `planWisdomDistribution` refuses a
package that is not `accepted`.

`lib/synthetic-corpus.ts` holds the ingestion seam for the external
three-business synthetic work-day corpus, which is declared `NOT_LOCATED` rather
than reinvented.
