# CropZero — Semantic Reframing Protocol + Reference Engine

**When a rectangle and meaning conflict, meaning wins.**

CropZero is a standalone, platform-neutral media technology. It is *developed*
inside this repository but is not *of* it: nothing under `src/cropzero/` imports
from the host application, a framework, a vendor SDK, or the network.
Extraction is a directory move plus a `package.json`.

## Why it exists

Conventional reframing asks "what rectangle fits?" and then silently destroys
whatever falls outside it. CropZero inverts the question: it asks what the image
*means*, records that as a preservation map, and treats any frame that cannot
hold the protected content as a decision requiring an explicit outcome —
including refusal.

A refusal is a legitimate, successful outcome. Silent destruction is the bug.

## Layers

| Layer | Path | Responsibility | May depend on |
| --- | --- | --- | --- |
| Protocol | `protocol/` | Versioned data contract, canonical serialisation, hashing, fail-closed validation. No logic. | nothing |
| Core | `core/` | Deterministic planning, geometry, policy, integrity assessment, multi-target preview, manifests. No I/O, no DOM. | protocol |
| Render | `render/` | Pixel execution behind the `Renderer` interface. `CanvasRenderer` is the browser implementation. | protocol, core |
| Adapters | `adapters/` | Detectors and platform presets — replaceable configuration, never authority. | protocol, core |
| Conformance | `conformance/` | Invariants any implementation must satisfy, plus a reference target. | protocol, core |
| Benchmark | `benchmark/` | Measured comparison against conventional baselines. | protocol, core, adapters |

Dependencies point one way only. `portability.test.ts` enforces this
mechanically: it fails the build if core code names the host system, reaches for
the DOM, or performs network access.

## The strategy ladder

Planning is deterministic and ordered. The first strategy that satisfies the
active policy wins; the ladder never reorders based on chance or clock.

```text
DIRECT_FIT → SAFE_CROP → COMPOSITION_SHIFT → SCALE_REPOSITION
           → CANVAS_EXTENSION → REVIEW_REQUIRED
```

Integrity outcomes: `SAFE`, `SAFE_WITH_REFRAME`, `PADDED`, `NEEDS_REVIEW`,
`REJECTED`. Every non-`SAFE` outcome carries human-readable reasons; a plan may
never claim safety it did not earn.

Policies: `STRICT` (no protected loss, no synthetic pixels beyond a hard
ceiling), `BALANCED` (bounded compromise, explained), `MANUAL` (auto-approves
nothing that needs synthetic pixels).

## Usage

```ts
import cropZero, { CanvasRenderer, decodeImageSource, buildPreservationMap,
  HeuristicGeometryDetector, GENERIC_FRAMES } from "./cropzero";

const decoded = await decodeImageSource(file);
const detection = await new HeuristicGeometryDetector().detect({ descriptor: decoded.descriptor });
const preservationMap = buildPreservationMap(decoded.descriptor, [detection]);

const preview = cropZero.planMany({
  source: decoded.descriptor,
  preservationMap,
  targets: GENERIC_FRAMES,
  policy: cropZero.policies.STRICT,
});

const renderer = new CanvasRenderer();
for (const plan of preview.plans) {
  if (plan.integrity.status === "REJECTED") continue; // refusal is an outcome
  const image = await renderer.render({ descriptor: decoded.descriptor, image: decoded.image }, plan);
}
```

The renderer executes a plan and may never re-plan, re-crop, or mutate it.
Every derivative renders from the **original** source — never from another
derivative.

## Invariants

1. Deterministic: identical input yields an identical plan and plan hash.
2. Protected regions are never silently discarded; loss is either prevented or reported.
3. Bounded: source rectangles always lie inside the source.
4. No pixel bytes ever appear in a manifest, log, or analytics payload.
5. Detectors propose; policy decides. A detector can never grant safety.
6. Protocol version is explicit and validated; unknown versions fail closed.

## Extraction checklist

- [x] Zero imports from the host application or framework
- [x] Zero network access in protocol, core, adapters, conformance, benchmark
- [x] Rendering isolated behind an interface
- [x] Conformance suite independent of the reference implementation
- [x] Enforced automatically by `__tests__/portability.test.ts`

Move `src/cropzero/` to its own repository, add a `package.json` with no
runtime dependencies, and the test suite passes unchanged.
