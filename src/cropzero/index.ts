/**
 * CropZero — Semantic Reframing Protocol + Reference Engine.
 *
 * Portable by construction: this package imports nothing from Atlas, no
 * framework, no network, no vendor SDK. Extraction is a directory move.
 *
 * Layer boundaries:
 *   protocol/    versioned data contract (no logic)
 *   core/        pure planning + integrity (no I/O, no DOM)
 *   render/      pixel execution behind an interface (browser today)
 *   adapters/    detectors + platform presets (replaceable configuration)
 *   conformance/ invariants any implementation must satisfy
 *   benchmark/   measured comparison against conventional baselines
 */

export * from "./sdk";
export { cropZero as default } from "./sdk";

export { CanvasRenderer, CANVAS_RENDERER_IDENTITY } from "./render/canvas-renderer";
export { compileRenderOps } from "./render/ops";
export type { RenderOps, PixelRect } from "./render/ops";
export type { Renderer, RenderSource, RenderOptions, RenderedImage } from "./render/renderer";
export { decodeImageSource, describeFile, sniffMimeType } from "./render/decode";
export type { DecodedSource } from "./render/decode";

export { HeuristicGeometryDetector, HEURISTIC_DETECTOR_ID } from "./adapters/detectors/heuristic-detector";
export type { Detector, DetectionResult, DetectionProposal } from "./adapters/detector";
export { GENERIC_FRAMES, EXAMPLE_PLATFORM_PRESETS, customAspectFrame, explicitSizeFrame, presetFrames } from "./adapters/presets/generic-frames";
export { planForExamplePlatform } from "./adapters/example-platform";
export { planTargets } from "./adapters/integrate";
export type { PlanTargetsRequest, PlanTargetsResponse, PlanTargetsOutcome } from "./adapters/integrate";
export type { ExamplePlatformRequest, ExamplePlatformResponse } from "./adapters/example-platform";

export { runConformanceSuite, referenceConformanceTarget, CONFORMANCE_FIXTURES } from "./conformance";
export type { ConformanceReport, ConformanceTarget, ConformanceFixture } from "./conformance/suite";

export { runBenchmark, formatBenchmarkSummary, BENCHMARK_CASES } from "./benchmark";
export type { BenchmarkReport, BenchmarkMetrics, BenchmarkCase } from "./benchmark/harness";
