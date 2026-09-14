# World Weaver ↔ Atlas — federation declaration and campaign-identity lens

Date: 2026-09-14
Standing: declaration only. No transport, no endpoint, no authority grant.

## What this pass did

1. Added the **Campaign Identity Lens** (`CampaignIdentityLens/v0`, `src/modules/software/campaign-identity.ts`) — the steward-declared Endless Technologies tree: the Atlas Kernel's internal sovereign systems and the three outward campaign identities ATLAS (virtual production), ALICE (virtual imagination) and A1-A1 (physical creation / R&D). It is a view, not a registry: it stores nothing, emits nothing and owns nothing.
2. Added an **opt-in campaign grouping to the Cosmos map** (`src/modules/cosmos/campaign-overlay.ts`, toggle in `CosmosConsole`). The canonical domain view remains the default and is unchanged. The overlay regroups the *same* body objects — same ids, luminosity and routes — under campaign identities, with an explicit "Unassigned" grouping for bodies with no declared campaign identity.
3. Promoted the **World Weaver federation edge** from `unavailable` to `declared`, naming `ForgeMediaHandoff/v1` as the contract on both embodiments, with code/test/doc evidence.
4. Added a read-only inspection surface at `/more/architecture/campaign-identities`.

## What this pass deliberately did not do

- No Atlas receiving endpoint, webhook, capability token or runtime transport.
- No write to the World Weaver project and no GitHub mutation.
- No new registry, table, event family or permission.
- No record invented for tree members that do not exist as software (Trade Hubs, Skills Foundry, persistent world runtime, Shenxia, Funny Pages, TradeMate, Sephiroth, wearables, embodied interfaces). Each is a typed absence with the question that would resolve it.

## Ownership boundary (unchanged)

- **World Weaver owns** its narrative, worldbuilding, media generation, provider adapters, artifact lineage and render truth. `canonicalTruthOwner` remains `product`.
- **Atlas owns** the `world-weaver` software identity in the account-level topology, the fact that a versioned handoff contract exists, the campaign-identity classification, and any Atlas-side validation that a future authorised transport would perform.
- **Neither** gains authority from this declaration. `authority.grantsAuthority` and `ForgeMediaHandoffV1.grantsAuthority` remain structurally `false`; `capabilitiesOffered` and `capabilitiesConsumed` remain empty.

## Edge standing

| Edge | State | Why |
| --- | --- | --- |
| World Weaver standalone | implemented | Lovable project 995593f6 exists; producer capability observed 2026-09-08 (commit 656cb62), not re-verified this pass. |
| Atlas mount | **declared** | `ForgeMediaHandoff/v1` exists in Atlas with a green contract suite. No endpoint, token or transport. |
| `atlas FEDERATES_WITH world-weaver` (holonarchy) | candidate | Unchanged. A contract is not a connection. |

Promotion to `implemented` requires an authorised Atlas receiving endpoint with capability gating; promotion to `tested` additionally requires an exercised bounded pseudonymous handoff. Neither is authorised by this pass.

## Provenance preserved

The earlier claim — "No seam exists in this repository; a future federation partner, nothing more" — is recorded in `provenance.supersedes` rather than deleted. The campaign tree is recorded as a steward declaration (Jarrod Cobb, 2026-09-14) with `declared` confidence, distinct from observed repository evidence. Stewardship is recorded through the existing identity ontology role, so it implies no parentage and no legal ownership.

## Validation

- `tsgo` clean.
- 374 tests across `src/modules/software`, `src/modules/cosmos` and `src/contracts` pass, including new invariants: every lens reference resolves or is typed absent; the overlay conserves exactly the canonical body set; the Atlas mount may not reach implemented or tested without a transport.
