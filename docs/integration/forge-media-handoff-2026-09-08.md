# Forge Media Handoff — bounded federation evidence

Date: 2026-09-08
Standing: provisional contract; no runtime transport or authority grant

## Identity and source evidence

- Product identity: `world-weaver` / The Forge / World Weaver.
- Product implementation: Lovable project `995593f6-bb03-4373-a951-10f637970a0d`.
- Observed Forge media implementation edit: `656cb62aef6d3bb36ad4ca77c26f7f6674f4b90d` (`Added Media Chain page`, 2026-09-08).
- The Forge-side implementation owns provider-neutral media capability metadata, `MediaManifest`, `IntegrityHandoff`, render/inspection planning and QA record structures.
- Its focused media suite reported 20 passing tests. No provider endpoint, secret or paid API was exercised in that implementation pass.

This record is an Atlas observation of a separate product. It does not copy the Forge implementation into Atlas and does not make Atlas the truth owner for media generation.

## Atlas contract added in this pass

`ForgeMediaHandoff/v1` defines the smallest evidence envelope Atlas may accept from Forge:

- opaque artifact identity and parent references;
- transformation count;
- typed manifest and sidecar digest references;
- explicit rights standing (`unknown`, `declared`, `verified`);
- protected-region integrity states;
- typed producer timestamp;
- explicit privacy boundary.

The contract structurally refuses raw media, prompt text, PII and authority transfer. Atlas receives evidence references only.

## Ownership boundary

### Forge owns

- media generation workflows and provider adapters;
- media capability vocabulary and provider-status metadata;
- artifact/derivative lineage inside the product;
- the experimental Continuity Loom taxonomy and any future provider translation;
- construction of `MediaManifest` / `IntegrityHandoff`-equivalent producer records.

### Atlas owns

- the `world-weaver` software identity in the account-level federation topology;
- the fact that this versioned handoff contract exists;
- Atlas-side validation of a received handoff before it can become provenance evidence;
- any Atlas event/evidence record created after a future authorised transport is implemented.

### Atlas does not own

- Forge narrative/media domain truth;
- provider selection, provider secrets or provider SDKs;
- raw media or prompt contents;
- CropZero internals;
- Diamond enforcement or trust decisions.

## Current relationship standing

The existing `atlas FEDERATES_WITH world-weaver` relationship remains **candidate**. This pass does not create a route, webhook, token, event subscriber or other runtime transport between products.

Therefore:

- the contract is implemented in Atlas;
- Forge producer capability is observed in the separate product;
- the end-to-end federation edge is **not** tested and must not be described as live;
- `grantsAuthority` remains structurally false.

A future pass may promote the edge only after an explicit transport is authorised, implemented and tested with bounded pseudonymous evidence.

## Presentation boundary

The Forge presentation sequence `FORGE -> INTEGRITY -> DIAMOND` is a product-level visual narrative. It does not create a new Atlas registry or imply those three stages are one subsystem. The six Continuity Loom anchors remain experimental and are not imported into Atlas canon by this contract.
