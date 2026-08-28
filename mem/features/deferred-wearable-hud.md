---
name: Deferred Wearable HUD Direction
description: Deferred/provisional design direction for an Atlas AR-glasses/head-up overlay; near-term slice is a 2D console only, spatial work explicitly deferred.
type: constraint
---

Recorded 2026-08-28. Status: **deferred / provisional**. Not a completed AR capability.

## Direction

Atlas is an overlay/projection across systems a business already runs, not a
replacement truth store and not a floating Clippy-style console. A future
commercial path is a lightweight wearable/head-up layer that observes and
projects context from an existing workflow while canonical data stays in the
underlying source product.

## Near-term target (the only thing in scope)

A simple **2D console/HUD**:

- reflow between compact (glanceable) and full views
- heads-up status, context, provenance/evidence
- current task / next action
- source handoff, human-confirmed

Implemented as a prototype at `/more/eyes-hud`
(`src/modules/eyes/hud.ts`, `src/components/eyes/EyesHud.tsx`) over the existing
Eyes projection and synthetic adapters. No packages, services, backend or
storage were added.

## Explicitly deferred

Spatial/3D rendering, world anchors, volumetric UI, WebXR, camera pipelines,
native glasses SDKs, and any navigation rewrite. Each requires its own decision
and is larger than a UI slice.

## Boundaries carried over unchanged

- Eyes doctrine and observer boundaries hold: observation-first, read-only, no
  write verb, typed absence, standing capped by evidence, 2T double-down gate.
- No identity recognition, no autonomous decisions, no continuous tracking, no
  hidden background capture.
- **Founder embodiment constraint:** Atlas is not to be designed for autonomous
  mobile or actuated hardware. A display-only AR/wearable overlay is the allowed
  hardware direction. Any actuation or moving embodiment requires a separate,
  explicit governance decision.
