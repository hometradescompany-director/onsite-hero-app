/** CropZero Conformance — the reference implementation as a conformance target. */

import { buildDerivativeManifest } from "../core/manifest";
import { plan } from "../core/planner";
import { CANVAS_RENDERER_IDENTITY } from "../render/canvas-renderer";
import type { ConformanceTarget } from "./suite";

export const referenceConformanceTarget: ConformanceTarget = {
  name: "cropzero-reference/0.1",
  plan: (input) => plan(input),
  manifest: (input) =>
    buildDerivativeManifest({
      source: input.source,
      preservationMap: input.preservationMap,
      target: input.target,
      plan: input.plan,
      renderer: CANVAS_RENDERER_IDENTITY,
      output: { ...input.plan.output, mimeType: input.source.mimeType },
      createdAt: "1970-01-01T00:00:00.000Z",
    }),
};
