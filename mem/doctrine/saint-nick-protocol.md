---
name: Saint Nick Protocol
description: Packaged distribution of an accepted development into recipient-appropriate gifts, scoped by capability and permission, with proof of delivery and a complete withholding manifest.
type: feature
---

When an accepted development has consequences across a substantial portion of Atlas, it may be packaged as a **Saint Nick distribution**: translated into recipient-appropriate gifts and delivered through the hierarchy, so no system has to independently rediscover, reinterpret or manually import the change.

**Saint Nick does not replace local authority.** Each recipient receives only the portion it is permitted and capable of accepting. Santa does not kick every door in and replace the furniture.

- A registry may receive a new schema.
- A planning organ may receive a new decision rule.
- A slow arrival system may receive only a migration marker.

Required properties: recipient-specific payloads (no identical-object expectation), proof of delivery supplied by the recipient, deferred opening for sleeping systems, exclusion lists for incompatible or unsafe recipients, and a complete manifest of what was distributed and what was withheld — with a reason for every withholding.

Constitutional position: Projection over Event + Capability + Relationship + Provenance. No new primitive, no new pillar. Not autonomous — it proposes, a steward delivers, the recipient proves receipt. Declining is a valid outcome.

Implementation: `src/modules/saint-nick` (pure; `planDistribution`, `reconcileDelivery`, `withheldByReason`). See `src/modules/saint-nick/DOCTRINE.md`.
