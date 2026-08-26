/**
 * CropZero Benchmark — synthetic case corpus.
 * Geometry only; no third-party imagery ships in this repository.
 */

import { GENERIC_FRAMES } from "../adapters/presets/generic-frames";
import { CENTRED_SUBJECT_FIXTURE, TWO_SUBJECT_FIXTURE, makeMap, makeSource, region } from "../conformance/fixtures";
import type { BenchmarkCase } from "./harness";

const TEXT_HEAVY: BenchmarkCase = {
  id: "text_heavy_banner",
  source: makeSource("czs_banner", 3000, 1000),
  preservationMap: makeMap(
    "czs_banner",
    [
      region("headline", { x: 0.05, y: 0.3, w: 0.55, h: 0.16 }, "MUST_PRESERVE", "text", "detector"),
      region("logo", { x: 0.78, y: 0.1, w: 0.14, h: 0.2 }, "MUST_PRESERVE", "logo", "detector"),
      region("texture", { x: 0, y: 0.7, w: 1, h: 0.3 }, "SAFE_TO_LOSE", "custom", "detector"),
    ],
    { x: 0.3, y: 0.38 },
  ),
  targets: GENERIC_FRAMES,
  annotated: true,
};

const OFF_CENTRE_PORTRAIT: BenchmarkCase = {
  id: "off_centre_portrait",
  source: makeSource("czs_portrait", 2000, 3000),
  preservationMap: makeMap("czs_portrait", [
    region("face", { x: 0.55, y: 0.1, w: 0.2, h: 0.16 }, "MUST_PRESERVE", "face", "detector"),
    region("body", { x: 0.45, y: 0.1, w: 0.4, h: 0.7 }, "SHOULD_PRESERVE", "person", "detector"),
    region("horizon", { x: 0, y: 0.62, w: 1, h: 0.02 }, "OPTIONAL", "horizon", "detector"),
  ]),
  targets: GENERIC_FRAMES,
  annotated: true,
};

export const BENCHMARK_CASES: readonly BenchmarkCase[] = [
  { id: "centred_subject", ...CENTRED_SUBJECT_FIXTURE, annotated: true },
  { id: "two_distant_subjects", ...TWO_SUBJECT_FIXTURE, annotated: true },
  TEXT_HEAVY,
  OFF_CENTRE_PORTRAIT,
];
