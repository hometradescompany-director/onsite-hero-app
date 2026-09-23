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

## 2026-09-20 — Media Forge attention-runtime observation

This is an **Atlas observation of product-owned evolution**, not a transfer of
truth ownership and not a federation-state promotion.

### Product-side change observed

The separate `hometradescompany-director/media-forge` repository now has a
candidate three-stage attention runtime stacked on the existing World Weaver /
Reality Engine lineage:

1. bounded **spotlight projection** — finite visible entities over a persistent
   canonical world;
2. bounded **continuity budget** — foreground, background-work and deferred
   attention tiers without deleting or demoting off-screen entities;
3. **causal wake** — deferred entities can be promoted when canonical state
   changes directly touch them or reach them through a bounded relationship
   neighbourhood.

The product-side architecture records the governing laws as:

- finite spotlight, persistent world;
- finite compute, persistent world;
- deferred is an attention state, not an absence state;
- wake is driven by canonical causality rather than timer churn;
- attention planning is revision-bound metadata and does not itself mutate
  canon.

### Evidence observed

- Media Forge PR #20, `Add bounded spotlight projection without shrinking the
  world`; branch `build/spotlight-projection-20260920`; observed mergeable.
- Media Forge PR #25, `Add bounded offscreen continuity work planning`; branch
  `build/continuity-budget-20260920`; observed mergeable.
- Media Forge PR #26, `Wake deferred continuity only when canon reaches it`;
  branch `build/causal-wake-20260920`; observed mergeable.
- Media Forge PR #34, `Record attention runtime topology and developmental
  provenance`; product-side topology/provenance documentation stacked on the
  causal-wake branch.

The implementation chain was triggered by a human design observation on
2026-09-20 while re-watching *Community*: a sitcom's finite foreground cast is a
constraint of the production surface, not evidence that off-screen people or
their causal histories cease to exist. Media Forge records that observation as
the design trigger, then preserves the three implementation steps as separate
events rather than retroactively treating the final architecture as inevitable.

### Validation standing

The Media Forge PRs above were observed as mergeable through GitHub. During the
build session, no GitHub Actions workflow runs or commit-status results were
observed on the heads of PRs #20, #25 or #26. Therefore:

- authored test files are observed;
- mergeability is observed;
- CI passing is **not observed**.

This distinction is preserved intentionally.

### Atlas topology consequence

**None at the federation edge.**

The `world-weaver` declaration remains:

- `canonicalTruthOwner: product`;
- standalone product implemented;
- Atlas mount `declared`;
- no endpoint;
- no webhook;
- no capability token;
- no runtime transport;
- no authority grant.

Atlas records only that the product's internal runtime topology evolved. It does
not copy the runtime graph, attention tiers, wake state or world canon into
Atlas.

### Developmental provenance

#### 2026-09-20 — Product-owned persistent-world attention topology observed

- **Change:** Atlas now has evidence that the World Weaver / Media Forge product
  lineage contains a candidate persistent-world attention runtime built from
  spotlight projection, bounded background continuity work and causal wake.
- **Replaces:** the earlier typed absence in the 2026-09-14 declaration that
  listed a "persistent world runtime" as software not yet evidenced in that
  pass. That earlier observation remains historically correct for 2026-09-14;
  this entry does not rewrite it.
- **Why:** product-side implementation now provides repository evidence for the
  runtime shape while preserving the existing Atlas/Product ownership boundary.
- **Evidence:** Media Forge PRs #20, #25, #26 and #34, observed through the
  connected GitHub repository on 2026-09-20.
- **Status:** candidate
- **Consequence:** Atlas may describe the product's runtime topology as an
  observed candidate in future projections, but the federation edge remains
  declared-only and gains no transport, capability or authority.
