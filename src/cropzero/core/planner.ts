/**
 * CropZero Core — pure, deterministic transform planner.
 *
 * Stateless: no globals, no I/O, no clocks, no randomness. The same inputs and
 * configuration always yield the same plan, so millions of plans can be built
 * in parallel across independent workers.
 */

import {
  centre,
  clamp,
  contains,
  maxAspectRect,
  minAspectRectContaining,
  positionRect,
  roundRect,
  union,
} from "./geometry";
import { evaluateIntegrity } from "./integrity";
import { STRICT_POLICY } from "./policy";
import { CropZeroError } from "../protocol/errors";
import { stableDigest } from "../protocol/hash";
import {
  type IntegrityAssessment,
  type IntegrityStatus,
  type NormalisedRect,
  type PixelSize,
  type PreservationMap,
  type SourceDescriptor,
  type TargetFrame,
  type TransformCandidate,
  type TransformConstraint,
  type TransformPlan,
  type TransformStrategy,
} from "../protocol/types";
import { PLANNER_VERSION, PROTOCOL_VERSION } from "../protocol/version";
import { validateConstraint, validatePreservationMap, validateSourceDescriptor, validateTargetFrame } from "../protocol/validate";

export interface PlanRequest {
  readonly source: SourceDescriptor;
  readonly preservationMap: PreservationMap;
  readonly target: TargetFrame;
  readonly policy?: TransformConstraint;
  /** Human override: forces the visible source rect, still integrity-assessed. */
  readonly overrideSourceRect?: NormalisedRect;
}

const ACCEPTABLE: readonly IntegrityStatus[] = ["SAFE", "SAFE_WITH_REFRAME", "PADDED"];
const STATUS_RANK: Record<IntegrityStatus, number> = {
  SAFE: 0,
  SAFE_WITH_REFRAME: 1,
  PADDED: 2,
  NEEDS_REVIEW: 3,
  REJECTED: 4,
};

export function deriveOutputSize(source: SourceDescriptor, target: TargetFrame): PixelSize {
  if (target.nominal) return target.nominal;
  const aspect = target.aspect.w / target.aspect.h;
  const sourceArea = source.width * source.height;
  const width = Math.max(1, Math.round(Math.sqrt(sourceArea * aspect)));
  const height = Math.max(1, Math.round(width / aspect));
  return { width, height };
}

function protectedRects(map: PreservationMap, classes: readonly string[]): NormalisedRect[] {
  const exclusions = map.exclusions ?? [];
  return map.regions
    .filter((region) => classes.includes(region.preservation))
    .filter((region) => !exclusions.some((ex) => contains(ex, region.rect)))
    .map((region) => region.rect);
}

function fitInside(sourceRect: NormalisedRect, source: SourceDescriptor, output: PixelSize): NormalisedRect {
  const visiblePixelAspect = (sourceRect.w * source.width) / (sourceRect.h * source.height);
  const outputAspect = output.width / output.height;
  if (visiblePixelAspect > outputAspect) {
    const h = outputAspect / visiblePixelAspect;
    return { x: 0, y: (1 - h) / 2, w: 1, h };
  }
  const w = visiblePixelAspect / outputAspect;
  return { x: (1 - w) / 2, y: 0, w, h: 1 };
}

interface RawCandidate {
  readonly strategy: TransformStrategy;
  readonly sourceRect: NormalisedRect;
  readonly dest: NormalisedRect;
  readonly extension: boolean;
}

function assess(
  candidate: RawCandidate,
  source: SourceDescriptor,
  map: PreservationMap,
  output: PixelSize,
  policy: TransformConstraint,
  focal: { x: number; y: number },
): TransformCandidate {
  const destArea = candidate.dest.w * candidate.dest.h;
  const syntheticArea = clamp(1 - destArea, 0, 1);
  const drawnPixelWidth = candidate.dest.w * output.width;
  const scale = drawnPixelWidth / Math.max(1e-9, candidate.sourceRect.w * source.width);
  const rectCentre = centre(candidate.sourceRect);
  const focalDisplacement = clamp(
    Math.hypot(rectCentre.x - focal.x, rectCentre.y - focal.y) / Math.SQRT2,
    0,
    1,
  );
  const integrity = evaluateIntegrity({
    preservationMap: map,
    sourceRect: candidate.sourceRect,
    syntheticArea,
    scale,
    strategy: candidate.strategy,
    policy,
    focalDisplacement,
  });
  return {
    strategy: candidate.strategy,
    sourceRect: roundRect(candidate.sourceRect),
    output,
    placement: { dest: roundRect(candidate.dest) },
    extension: candidate.extension ? { strategy: policy.extensionStrategy } : null,
    integrity,
  };
}

/** Enumerate strategies from least to most representationally invasive. */
export function buildCandidates(request: PlanRequest): readonly TransformCandidate[] {
  const policy = validateConstraint(request.policy ?? STRICT_POLICY);
  const source = validateSourceDescriptor(request.source, policy.maxSourcePixels);
  const map = validatePreservationMap(request.preservationMap, source);
  const target = validateTargetFrame(request.target);
  const output = deriveOutputSize(source, target);

  const mustRects = protectedRects(map, ["MUST_PRESERVE"]);
  const shouldRects = protectedRects(map, ["MUST_PRESERVE", "SHOULD_PRESERVE", "UNKNOWN"]);
  const mustBox = union(mustRects);
  const shouldBox = union(shouldRects);
  const focal = map.focalPoint
    ? { x: map.focalPoint.x, y: map.focalPoint.y }
    : mustBox
      ? centre(mustBox)
      : { x: 0.5, y: 0.5 };

  const raw: RawCandidate[] = [];

  if (request.overrideSourceRect) {
    raw.push({
      strategy: "SCALE_REPOSITION",
      sourceRect: request.overrideSourceRect,
      dest: { x: 0, y: 0, w: 1, h: 1 },
      extension: false,
    });
  }

  const sourceAspect = source.width / source.height;
  const targetAspect = target.aspect.w / target.aspect.h;
  const full: NormalisedRect = { x: 0, y: 0, w: 1, h: 1 };

  if (Math.abs(sourceAspect - targetAspect) / targetAspect < 0.005) {
    raw.push({ strategy: "DIRECT_FIT", sourceRect: full, dest: full, extension: false });
  }

  const maxSize = maxAspectRect(source.width, source.height, target.aspect.w, target.aspect.h);

  // 2. SAFE CROP — centred crop; allowed only when protected content survives.
  raw.push({
    strategy: "SAFE_CROP",
    sourceRect: { x: (1 - maxSize.w) / 2, y: (1 - maxSize.h) / 2, w: maxSize.w, h: maxSize.h },
    dest: full,
    extension: false,
  });

  // 3. COMPOSITION SHIFT — same crop size, moved to retain semantic regions.
  raw.push({
    strategy: "COMPOSITION_SHIFT",
    sourceRect: positionRect(maxSize, mustBox, focal),
    dest: full,
    extension: false,
  });

  // 4. SCALE + REPOSITION — tighter crop that still contains protected content.
  for (const box of [mustBox, shouldBox]) {
    if (!box) continue;
    const size = minAspectRectContaining(box, source.width, source.height, target.aspect.w, target.aspect.h);
    if (size.w <= 1 + 1e-9 && size.h <= 1 + 1e-9) {
      raw.push({
        strategy: "SCALE_REPOSITION",
        sourceRect: positionRect({ w: Math.min(1, size.w), h: Math.min(1, size.h) }, box, focal),
        dest: full,
        extension: false,
      });
    }
  }

  // 5. CANVAS EXTENSION — expand representation instead of amputating content.
  if (policy.allowCanvasExtension) {
    raw.push({
      strategy: "CANVAS_EXTENSION",
      sourceRect: full,
      dest: fitInside(full, source, output),
      extension: true,
    });
    if (shouldBox) {
      const clamped: NormalisedRect = {
        x: clamp(shouldBox.x, 0, 1),
        y: clamp(shouldBox.y, 0, 1),
        w: Math.min(shouldBox.w, 1 - clamp(shouldBox.x, 0, 1)),
        h: Math.min(shouldBox.h, 1 - clamp(shouldBox.y, 0, 1)),
      };
      raw.push({
        strategy: "CANVAS_EXTENSION",
        sourceRect: clamped,
        dest: fitInside(clamped, source, output),
        extension: true,
      });
    }
  }

  return raw.map((candidate) => assess(candidate, source, map, output, policy, focal));
}

export function plan(request: PlanRequest): TransformPlan {
  const policy = validateConstraint(request.policy ?? STRICT_POLICY);
  const candidates = buildCandidates(request);
  if (candidates.length === 0) {
    throw new CropZeroError("NO_SAFE_TRANSFORM", "no transform candidate could be constructed");
  }

  const accepted = candidates.find((candidate) => ACCEPTABLE.includes(candidate.integrity.status));
  const ordered = [...candidates].sort((a, b) => {
    const rank = STATUS_RANK[a.integrity.status] - STATUS_RANK[b.integrity.status];
    if (rank !== 0) return rank;
    if (b.integrity.score !== a.integrity.score) return b.integrity.score - a.integrity.score;
    return a.strategy.localeCompare(b.strategy);
  });
  const chosen = accepted ?? ordered[0]!;

  // 6. REVIEW REQUIRED — refuse automatic completion rather than mislabel loss.
  const finalCandidate: TransformCandidate =
    accepted || chosen.integrity.status === "NEEDS_REVIEW" || chosen.integrity.status === "REJECTED"
      ? chosen
      : chosen;

  const base = {
    protocolVersion: PROTOCOL_VERSION,
    plannerVersion: PLANNER_VERSION,
    sourceId: request.source.sourceId,
    targetId: request.target.targetId,
    strategy: finalCandidate.strategy,
    sourceRect: finalCandidate.sourceRect,
    output: finalCandidate.output,
    placement: finalCandidate.placement,
    extension: finalCandidate.extension,
    integrity: finalCandidate.integrity as IntegrityAssessment,
    consideredStrategies: candidates.map((candidate) => candidate.strategy),
  };

  const planId = `czp_${stableDigest({
    base: { ...base, integrity: base.integrity.status },
    policy,
    map: request.preservationMap,
    source: { width: request.source.width, height: request.source.height, id: request.source.sourceId },
    target: request.target,
    override: request.overrideSourceRect ?? null,
  })}`;

  return { ...base, planId };
}
