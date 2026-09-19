# CropZero — 15 minute evaluation

**Problem:** automated reframing of one image into many aspect ratios silently destroys the part that mattered (a face, a caption, a logo).
**What CropZero is:** a deterministic planner plus a versioned protocol that, given content regions *you* supply, produces a crop/extension plan and machine-readable integrity reasons — or refuses. It never guesses what is in the pixels.

Proprietary. This directory is supplied for private technical evaluation only.

## 1. Copy and look (2 min)

```
cp -r cropzero/ your-repo/packages/cropzero
```

Zero runtime dependencies, ESM, TypeScript source. `core/` and `protocol/` contain no DOM, no `fetch`, no globals — enforced by `__tests__/portability.test.ts`.

Layers: `protocol/` data contract · `core/` pure planning + integrity · `render/` pixel execution behind an interface · `adapters/` detectors and target frames · `conformance/` invariants · `benchmark/` measured comparison.

## 2. Run the example (3 min)

`examples/platform-integration.ts` — caller supplies source dimensions, a detection result, three target frames; CropZero returns plans, strategies and integrity reasons.

```
bun src/cropzero/examples/platform-integration.ts
```

## 3. Inject your existing vision stack (5 min)

CropZero ships a geometric heuristic detector that **does not claim face or text detection**. You are expected to replace it. Two options:

- Implement the `Detector` interface (`adapters/detector.ts`), or
- Skip detectors entirely and hand `planTargets` a `DetectionResult[]` shaped from whatever your pipeline already emits — plus `protectedRegions` for human-pinned areas, which always outrank detector output.

```ts
import { planTargets } from "cropzero/adapters";

const { outcomes, preview } = planTargets({
  source,                 // SourceDescriptor: id, width, height, mime
  detections,             // your detector output, as data
  protectedRegions,       // optional human pins
  targets,                // your TargetFrame[] / TargetPreset[]
  mode: "STRICT",         // or BALANCED / MANUAL, or an explicit policy
});
```

Kind→preservation-class mapping is configurable; the default treats face, person, text, logo and primary subject as `MUST_PRESERVE`.

## 4. Run the tests (2 min)

```
bunx vitest run src/cropzero
```

Covers protocol validation, planner determinism, integrity scoring, multi-target survival, renderer ops, adapters, the conformance suite (invariants any implementation must satisfy, including a deliberately non-conforming implementation being caught), and the portability guard.

## 5. Run the benchmark (2 min)

```
bunx vitest run src/cropzero/__tests__/benchmark.test.ts
```

`benchmark/` compares CropZero against centre-crop and other conventional baselines on protected-content retention, protected-clip rate, determinism and manual-intervention rate.

## Evidence status — read before quoting any number

- **Synthetic:** every benchmark figure. The corpus in `benchmark/cases.ts` is generated geometry, not photographs. The report carries a `protocolNote` stating this. It demonstrates planner behaviour, not real-world performance.
- **Verified in code:** determinism (same inputs and planner version produce the identical plan), source immutability, fail-closed handling of unknown protocol versions, refusal to silently discard protected regions, plan/manifest reconstruction data.
- **Not measured here:** accuracy on real imagery, perceived crop quality, throughput at production volume, and detector quality — that last one is yours, not CropZero's.
- **Unverified configuration:** the `EXAMPLE_PLATFORM_PRESETS` frames are illustrative and marked `verificationStatus: "unverified"`. No real platform's published image specification is asserted anywhere in this package.

## What a paid pilot would validate

1. Retention and clip rates on a sample of *your* imagery with *your* detector attached.
2. Agreement between CropZero's integrity status and your reviewers' judgement — i.e. whether `SAFE` is actually safe and `NEEDS_REVIEW` is actually worth a human.
3. Manual intervention rate against your current process.
4. Throughput and renderer fit in your pipeline (the bundled renderer is canvas-based; the interface is substitutable).
5. Conformance of your own implementation, if you plan to reimplement the protocol.

## Non-claims

- No claim of face, text, or object detection accuracy. The bundled detector is geometric only.
- No claim of real-world quality improvement; all shipped measurements are synthetic.
- No uptime, scale, throughput, customer or production-maturity claim.
- No generative fill: canvas extension uses declared, bounded strategies and is recorded in the plan.
- No network access, telemetry, or vendor SDK anywhere in the package.
- No open-source license is granted by this directory being readable.
