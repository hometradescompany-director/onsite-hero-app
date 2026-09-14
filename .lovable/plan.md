# Connecting World Weaver to Atlas — declaration and map lens

This pass makes the relationship between Atlas and World Weaver (the Forge / Endless Technologies render) **visible and truthful** without building any live connection. No endpoint, no transport, no authority granted. Everything added is a declaration or a view over records that already exist.

## What you will see when it is done

1. A new **campaign-identity lens** in Atlas that shows the Endless Technologies tree exactly as you described it: the Atlas Kernel with its internal sovereign systems, and the three outward campaign identities (ATLAS, ALICE, A1-A1) with their products beneath them.
2. The **same Cosmos map you already have**, with a toggle: the normal domain view, or the campaign-identity regrouping. Nothing is removed; bodies are the same real objects, only grouped differently.
3. **World Weaver's entry upgraded** in the federation registry from "no seam at all" to a declared seam with evidence — pointing at the `ForgeMediaHandoff/v1` contract that already exists here — while still stating plainly that nothing has been transmitted or tested.
4. A written record of this pass, so the reasoning survives.

## Boundaries this pass keeps

- No Atlas receiving endpoint, no webhook, no token, no runtime transport.
- The federation edge stays **declared**, never "implemented" or "tested".
- World Weaver keeps ownership of its own narrative, media and render truth. Atlas owns only the identity mapping, the fact that the contract exists, and the campaign-identity classification.
- No duplicate truth store: the lens points at existing software identities, consoles, modules and registries.
- Both provenance lines are preserved — the existing Atlas domain map and the campaign-identity framing coexist; neither overwrites the other.

## Technical detail

**New: campaign identity lens** — `src/modules/software/campaign-identity.ts`

A declarative projection, data only, with no storage and no new registry:

- `CampaignIdentityId`: `atlas-kernel` | `campaign.atlas` | `campaign.alice` | `campaign.a1a1`.
- Each node carries: label, character ("virtual production", "virtual imagination", "physical creation / R&D"), and a list of **references** — each reference is either a `softwareId` already present in `FEDERATION_REGISTRY` / the Software Hub registry, a cosmos body id, or a typed absence (`u("not-yet-declared")`) for things named in the tree that have no record here yet (Trade Hubs, Shenxia, TradeMate, Sephiroth, wearables, persistent world runtime, Funny Pages).
- Root: Endless Technologies as the steward identity, using the existing identity ontology roles (steward ≠ owner ≠ parent). No new ownership claim is created.
- Invariant enforced by tests: every reference either resolves to an existing record or is a typed absence. No fabricated ids, no reference that grants a capability.

**Map overlay** — `src/modules/cosmos/campaign-overlay.ts` + a toggle in `CosmosConsole.tsx`

- A pure function that takes the existing `buildCosmos()` result and regroups the same `CosmosNode` objects under campaign-identity galaxies, leaving bodies untouched (same ids, same luminosity, same routes).
- Bodies with no declared campaign identity land in an honest "unassigned" grouping rather than being hidden or guessed.
- The toggle defaults to the current domain view; the campaign view is opt-in and persisted the same way other map preferences are.
- Constellations are carried through unchanged.

**Federation registry update** — `src/modules/software/federation.ts`, `world-weaver` entry

- `atlasMount.state`: `unavailable` → `declared`.
- `atlasMount.contract`: `ForgeMediaHandoff/v1`, with evidence `src/contracts/forge-media-handoff/v1/index.ts` and `docs/integration/forge-media-handoff-2026-09-08.md`.
- `standalone.contract`: the same contract, declared.
- `eventHandoff`: direction `inbound` (Forge → Atlas), idempotency typed unknown until a transport exists.
- `capabilitiesOffered` stays empty; `authority` stays `NO_AUTHORITY`; `canonicalTruthOwner` stays `product`.
- `uncertainty` keeps and extends the existing statement: contract exists in Atlas, producer capability observed in the separate product, edge not implemented and not tested, `grantsAuthority` structurally false.
- Campaign identity recorded as `campaign.alice` via the lens, not as a new field duplicating truth.

**Tests**

- Campaign lens: references resolve or are typed absences; no duplicate software ids; no authority fields.
- Overlay: regrouped map contains exactly the same body ids as the canonical map (no loss, no invention); unassigned bucket accounted for.
- Federation: existing suite updated so World Weaver asserts `declared` (not `tested`), contract present, authority still none.

**Record** — `docs/integration/world-weaver-federation-declaration-2026-09-14.md`

Identity, what was declared, what was deliberately not built, the evidence used, and the conditions that would later justify promoting the edge to implemented.

## Out of scope (explicitly deferred)

- Atlas-side handoff endpoint and capability token issuance.
- Any write to the World Weaver project or to GitHub.
- Creating records for tree members that do not yet exist as software (TradeMate, Sephiroth, Shenxia, persistent world runtime) — they appear as named, typed absences only.
