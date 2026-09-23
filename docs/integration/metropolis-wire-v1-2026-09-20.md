# Metropolis Wire v1 — integration receipt

Date: 2026-09-20  
Scope: Atlas ↔ Swarm Home Hub ↔ Diamond Security Suite, with Council/v0 as a read-only topology projection.

## Pre-write ownership gate

| Question | Answer |
| --- | --- |
| **What does it own?** | No new registry. Atlas keeps global identity references, Gateway capability grants, canonical event custody, evidence and stewardship. Swarm owns operational residence/habitat/readiness. Diamond owns defensive execution and its final local authorisation gate. Council owns only its advisory transcript and topology projection. |
| **What does it know?** | Cross-repository seams carry opaque references, bounded decisions, event identities and attributable receipts. No repository receives another repository's database handle or product-domain model. |
| **What events does it emit?** | Existing Gateway requests continue to emit allowed/refused audit events. Swarm continues to emit `swarm.residence.*`. Diamond continues to emit local findings/refusals/receipts. This pass does not invent a parallel event stream. |
| **What relationships does it maintain?** | Gateway client → capability; external identity → Atlas identity; Swarm residence → Atlas identity/authority reference; Diamond handoff → local authorisation review; Council projection → federation declarations. |

## Wiring

1. Atlas extends its existing Gateway instead of creating another authority service. A caller must hold `read:authority.swarm.residence` before the new `atlas-authority/v1` endpoint will answer.
2. The authority endpoint only recognises an enabled opaque `agent_identity` mapping. Its positive answer is not a residence admission. Swarm still enforces its own habitat and lifecycle rules.
3. Swarm Home Hub remains the canonical owner of residence/readiness truth and receives concrete Atlas identity + authority adapters. Follow-up PR #97 adds retry-safe `atlas-event/v1` delivery by treating the residence journal itself as the outbox source of truth; a missing delivered receipt remains pending and replay uses the same deterministic Atlas event UUID.
4. Diamond receives an `AtlasDiamondHandoff/v1` validation seam that can carry opaque scope/evidence references into local review, but can never create an accepted target or bypass the command broker.
5. Council/v0 receives `CouncilMetropolisProjection/v1`: a skyline over the connected organs, not an administrative super-user.

## Reconsolidation rule

The repository-specific suites remain the reflexes of each organ. The Atlas Metropolis Gate is one higher-order theorem over their declared boundaries. It does **not** replace, flatten or delete the existing suites.

## Intentionally withheld from v1

- Swarm provenance-receipt retrieval over HTTP remains fail-closed until Atlas exposes a dedicated evidence transport.
- Swarm outbound event delivery semantics are now repository-implemented and CI-verified. Production durability remains unclaimed until a deployed host supplies durable `EventJournal` and `AtlasDeliveryLedger` adapters.
- Diamond network transport remains withheld. The handoff contract is validated locally before a future authenticated transport is introduced.
- `seed.diamond-runtime-expansion` remains deferred. No new scanner, exploit path, scheduler, target scope or operation is authorised here.

These absences are part of the receipt, not TODOs disguised as implementation.
