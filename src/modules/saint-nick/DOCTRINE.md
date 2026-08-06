# Saint Nick Protocol

Status: **candidate** (Policy layer). Not ratified. Nothing here is a new primitive.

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
