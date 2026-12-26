# Cosmos viewport projection - 2026-09-20

## Intent

Restore the original scale invariant for Atlas spatial rendering:

> The client does not interpret the whole universe. It receives and renders the bounded scene around the current focus and camera.

A phone, browser tab, desktop workspace, or future headset should pay for the scene in front of it, not for the total size of Atlas behind it.

## Existing systems found before implementation

- **Cosmos** already owns geometry and legibility for the Map lens.
- **Atlas Home spatial stage** already owns camera continuity for its own projection.
- **Core Constellation** already owns the derived software identity/repository reconciliation used by the new Software stars lens.
- No existing Cosmos viewport, frustum, scene-window, spatial-index, LOD, or tiling contract was found in the current source tree.

This work therefore extends Cosmos rather than creating another map or registry.

## System Architect gate

### What does it own?

No canonical domain data.

The scene-window module owns only a bounded **render projection contract**: given a focus, camera bounds, scale and render budget, decide which already-declared bodies are necessary for the current frame.

It is not a registry and does not persist bodies, camera state, relationships or events.

### What does it know?

Only:
- the current focused Cosmos node;
- deterministic local geometry for its immediate scene;
- the current viewport bounds and render scale;
- an explicit render budget;
- optional selected identity so a selected body is never culled from its own inspection frame.

It does not need to know the size of the complete Atlas event field.

### What events does it emit?

None.

Pan, zoom, culling and LOD are view transformations, not state transitions. Rendering a body is not an Atlas event.

### What relationships does it maintain?

None persistently.

It preserves references to the relationships already supplied by the active Cosmos projection. A future remote scene source may return relationship references for the same bounded window, but the scene-window layer cannot invent or own them.

## Scale contract

A render consumer asks for a bounded scene using:

- focused identity;
- world-space viewport bounds;
- effective scale;
- overscan;
- maximum body budget;
- selected identity, if any.

The response contains only the bodies required for that frame plus explicit accounting of how many candidates were outside the viewport or withheld by budget.

The current implementation uses a **local adapter** over the in-memory Cosmos focus because the present Atlas map is small.

The projection contract itself now consumes a **source-neutral candidate packet** rather than a `CosmosNode` tree. That packet contains only:
- the focused identity;
- the candidate bodies supplied by the source;
- optional upstream accounting for bodies already omitted outside the requested window.

The local adapter derives that packet from the focused node. A later server-side spatial index can therefore satisfy the same projection contract without materialising the complete focus tree on the client. If a remote source performs spatial culling before transport, it must preserve omission accounting and include any selected identity required for inspection continuity.

## Level of detail

LOD is derived from effective render scale:

- **overview**: bodies and major relationships; labels are aggressively reduced;
- **standard**: normal labels and inspection affordances;
- **detail**: richer local labels/secondary marks are permitted.

LOD changes presentation only. It cannot change identity, standing, authority, provenance or relationship truth.

## Non-claims

This pass does not yet add:
- a database spatial index;
- a remote scene endpoint;
- WebGL/WebGPU;
- persistent world coordinates for every Atlas identity;
- prefetching across neighbouring scene windows;
- relationship tiling across remote partitions.

Those are later transport/render implementations behind the same bounded scene contract.

## Pressure test

The immediate beneficiary is every constrained client. The observable invariant is simple: DOM/render work is bounded by the current viewport and explicit budget rather than by total universe size.

This is required before increasing visual density. Otherwise a prettier map simply becomes a prettier denial-of-service against the phone.

## 2026-09-20 follow-up — remove the hidden local-tree dependency

A pressure test found that the original source-agnostic claim was only partially true: `projectSceneWindow()` still accepted a complete `CosmosNode`, which meant the caller had to materialise the local focus tree before the projector could cull it.

The follow-up separates:
- **source**: produces a bounded `CosmosSceneCandidates` packet;
- **projection**: `projectSceneCandidates()` applies viewport, selection, LOD and budget rules;
- **local compatibility**: `projectSceneWindow()` remains as the current small-map adapter.

A focused test proves the projector can represent a 1,000-body source using a three-body packet plus upstream omission accounting. This does not prove remote streaming performance, but it removes the architectural requirement that the client possess the full local tree before projection.
