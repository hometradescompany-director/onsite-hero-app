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

## Amendment — eligibility, package, chimney (2026-08-06)

Promotion boundary: Discovery → Candidate → Tested → Accepted → Saint Nick
Eligible → Packaged → Distributed → Reconciled. Only accepted developments
board the sleigh.

Eligibility threshold: consequences cross multiple organs, multiple speeds of
system, or alter a continuity dimension (identity, permissions, auditability,
provenance, interpretation). Not a file count.

Sealed package freezes authority, doctrine basis, gift variants, dependencies,
activation conditions, delivery window, verification rules, rollback path,
derived exception registry and continuity record.

Children receive through a chimney — inspect, validate, accept, defer,
reject-with-reason, activate, report-state — never through an open wall.
Delivery does not imply activation.

Modules: `src/modules/saint-nick/lib/{eligibility,package,chimney}.ts`.

## Amendment — wisdom distribution to Holon templates (2026-08-28)

Saint Nick may route an **accepted** development to Holon TEMPLATE identities as
recipient-appropriate knowledge: projection, summary, question set or source
bundle. This is knowledge routing and interpretive specialisation — never
training, never silent belief mutation, never promotion.

Invariants: knowledge gifts are `notification` only (never schema, decision
rule or capability); a template that receives a gift stays a template with no
evidence, advisory or agentic standing; an identity skin grants nothing; the
package carries source refs, epistemic standing, uncertainties, contradictions
and every withholding reason; recipients inspect / accept / defer /
reject-with-reason through the chimney, and delivery is not activation.

Modules: `src/modules/saint-nick/lib/wisdom.ts`,
`src/modules/saint-nick/lib/synthetic-corpus.ts`.

Typed absence (as at 2026-08-28): the three-business synthetic work-day corpus
was `NOT_LOCATED` in this repository. The ingestion
interface and fixture schema exist so it can be attached later without an API
change. The bundled fixture is labelled `demonstration` and is never the
recovered corpus.

## Amendment — eligibility seam, source registration, receipts lens (2026-08-29)

Eligibility is now a pure precondition, not a convention. `planWisdomDistribution`
depends on `validateWisdomEligibility`: an accepted package with a facet carrying
no source refs, irreconcilable source refs, contradictions its declared standing
cannot hold, or a reference to an unmounted external source produces **no
manifest at all**. Refusals are typed and reason-bearing.

Source registration replaces the generic corpus absence. The three-business
corpus is `recovered_external_not_mounted`: the fixture books are known by id,
period, deterministic seed and verified counts, but their payloads are held
outside the repository. Manifest knowledge is not evidence — an unmounted source
cannot become accepted evidence and cannot generate a gift. The earlier
`not_located` observation is preserved in the registration history.

Receipts are inspectable at `/atlas/holons` → "Saint Nick receipts": a read-only
demonstration audit lens (no receipt store is persisted) tracing routing,
provenance, withholding reasons and chimney outcomes per recipient, and restating
that delivery is not activation.
