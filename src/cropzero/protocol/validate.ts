/**
 * CropZero — schema validation. Fails closed: invalid protocol input never
 * degrades into a best-effort destructive crop.
 */

import { CropZeroError, type CropZeroErrorDetail } from "./errors";
import {
  EXTENSION_STRATEGIES,
  PRESERVATION_CLASSES,
  TRANSFORM_STRATEGIES,
  type NormalisedPoint,
  type NormalisedRect,
  type PreservationMap,
  type SourceDescriptor,
  type SourceMimeType,
  type TargetFrame,
  type TransformConstraint,
  type TransformPlan,
} from "./types";
import { isSupportedProtocolVersion } from "./version";

export const SUPPORTED_MIME_TYPES: readonly SourceMimeType[] = ["image/jpeg", "image/png", "image/webp"];

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function pushRect(details: CropZeroErrorDetail[], field: string, value: unknown): void {
  if (!isRecord(value)) {
    details.push({ field, message: "rect must be an object" });
    return;
  }
  for (const key of ["x", "y", "w", "h"] as const) {
    if (!isFiniteNumber(value[key])) details.push({ field: `${field}.${key}`, message: "must be a finite number" });
  }
  const { x, y, w, h } = value as unknown as NormalisedRect;
  if (isFiniteNumber(w) && w <= 0) details.push({ field: `${field}.w`, message: "must be > 0" });
  if (isFiniteNumber(h) && h <= 0) details.push({ field: `${field}.h`, message: "must be > 0" });
  if (isFiniteNumber(x) && (x < -1e-6 || x > 1)) details.push({ field: `${field}.x`, message: "must be within 0..1" });
  if (isFiniteNumber(y) && (y < -1e-6 || y > 1)) details.push({ field: `${field}.y`, message: "must be within 0..1" });
  if (isFiniteNumber(x) && isFiniteNumber(w) && x + w > 1 + 1e-6)
    details.push({ field: `${field}`, message: "must not exceed the source width" });
  if (isFiniteNumber(y) && isFiniteNumber(h) && y + h > 1 + 1e-6)
    details.push({ field: `${field}`, message: "must not exceed the source height" });
}

function assertProtocolVersion(value: unknown, field: string, details: CropZeroErrorDetail[]): void {
  if (!isSupportedProtocolVersion(value)) {
    details.push({ field, message: `unsupported protocol version: ${String(value)}` });
  }
}

export function validateSourceDescriptor(input: unknown, maxSourcePixels = 80_000_000): SourceDescriptor {
  const details: CropZeroErrorDetail[] = [];
  if (!isRecord(input)) throw new CropZeroError("INVALID_SOURCE", "source descriptor must be an object");
  assertProtocolVersion(input["protocolVersion"], "protocolVersion", details);
  if (typeof input["sourceId"] !== "string" || input["sourceId"].length === 0)
    details.push({ field: "sourceId", message: "required non-empty string" });
  if (typeof input["sourceId"] === "string" && input["sourceId"].startsWith("data:"))
    details.push({ field: "sourceId", message: "must not embed image data" });
  for (const key of ["width", "height"] as const) {
    const v = input[key];
    if (!isFiniteNumber(v) || v <= 0 || !Number.isInteger(v))
      details.push({ field: key, message: "must be a positive integer" });
  }
  if (!SUPPORTED_MIME_TYPES.includes(input["mimeType"] as SourceMimeType))
    details.push({ field: "mimeType", message: `unsupported: ${String(input["mimeType"])}` });
  if (details.length > 0) {
    const versionIssue = details.some((d) => d.field === "protocolVersion");
    throw new CropZeroError(
      versionIssue ? "UNSUPPORTED_PROTOCOL_VERSION" : "INVALID_SOURCE",
      "invalid source descriptor",
      details,
    );
  }
  const source = input as unknown as SourceDescriptor;
  if (source.width * source.height > maxSourcePixels) {
    throw new CropZeroError("MEMORY_LIMIT", "source exceeds the configured pixel ceiling", [
      { field: "width*height", message: `${source.width * source.height} > ${maxSourcePixels}` },
    ]);
  }
  return source;
}

export function validatePreservationMap(input: unknown, source?: SourceDescriptor): PreservationMap {
  const details: CropZeroErrorDetail[] = [];
  if (!isRecord(input)) throw new CropZeroError("INVALID_PRESERVATION_MAP", "preservation map must be an object");
  assertProtocolVersion(input["protocolVersion"], "protocolVersion", details);
  if (typeof input["sourceId"] !== "string" || input["sourceId"].length === 0)
    details.push({ field: "sourceId", message: "required non-empty string" });
  if (source && input["sourceId"] !== source.sourceId)
    details.push({ field: "sourceId", message: "must reference the supplied source" });
  const regions = input["regions"];
  if (!Array.isArray(regions)) {
    details.push({ field: "regions", message: "must be an array" });
  } else {
    const seen = new Set<string>();
    regions.forEach((region, index) => {
      const field = `regions[${index}]`;
      if (!isRecord(region)) {
        details.push({ field, message: "must be an object" });
        return;
      }
      if (typeof region["id"] !== "string" || region["id"].length === 0)
        details.push({ field: `${field}.id`, message: "required non-empty string" });
      else if (seen.has(region["id"])) details.push({ field: `${field}.id`, message: "duplicate region id" });
      else seen.add(region["id"]);
      if (!PRESERVATION_CLASSES.includes(region["preservation"] as never))
        details.push({ field: `${field}.preservation`, message: "unknown preservation class" });
      if (region["confidence"] !== undefined) {
        const c = region["confidence"];
        if (!isFiniteNumber(c) || c < 0 || c > 1)
          details.push({ field: `${field}.confidence`, message: "must be within 0..1" });
      }
      if (!["detector", "human", "inherited", "default"].includes(region["origin"] as string))
        details.push({ field: `${field}.origin`, message: "unknown origin" });
      pushRect(details, `${field}.rect`, region["rect"]);
    });
  }
  const focal = input["focalPoint"];
  if (focal !== undefined) {
    if (!isRecord(focal)) details.push({ field: "focalPoint", message: "must be an object" });
    else {
      const point = focal as unknown as NormalisedPoint;
      if (!isFiniteNumber(point.x) || point.x < 0 || point.x > 1)
        details.push({ field: "focalPoint.x", message: "must be within 0..1" });
      if (!isFiniteNumber(point.y) || point.y < 0 || point.y > 1)
        details.push({ field: "focalPoint.y", message: "must be within 0..1" });
    }
  }
  const exclusions = input["exclusions"];
  if (exclusions !== undefined) {
    if (!Array.isArray(exclusions)) details.push({ field: "exclusions", message: "must be an array" });
    else exclusions.forEach((rect, i) => pushRect(details, `exclusions[${i}]`, rect));
  }
  if (details.length > 0) {
    const versionIssue = details.some((d) => d.field === "protocolVersion");
    throw new CropZeroError(
      versionIssue ? "UNSUPPORTED_PROTOCOL_VERSION" : "INVALID_PRESERVATION_MAP",
      "invalid preservation map",
      details,
    );
  }
  return input as unknown as PreservationMap;
}

export function validateTargetFrame(input: unknown): TargetFrame {
  const details: CropZeroErrorDetail[] = [];
  if (!isRecord(input)) throw new CropZeroError("INVALID_TARGET", "target frame must be an object");
  assertProtocolVersion(input["protocolVersion"], "protocolVersion", details);
  if (typeof input["targetId"] !== "string" || input["targetId"].length === 0)
    details.push({ field: "targetId", message: "required non-empty string" });
  const aspect = input["aspect"];
  if (!isRecord(aspect)) details.push({ field: "aspect", message: "must be an object" });
  else {
    for (const key of ["w", "h"] as const) {
      const v = aspect[key];
      if (!isFiniteNumber(v) || v <= 0) details.push({ field: `aspect.${key}`, message: "must be > 0" });
    }
  }
  const nominal = input["nominal"];
  if (nominal !== undefined) {
    if (!isRecord(nominal)) details.push({ field: "nominal", message: "must be an object" });
    else
      for (const key of ["width", "height"] as const) {
        const v = nominal[key];
        if (!isFiniteNumber(v) || v <= 0 || !Number.isInteger(v))
          details.push({ field: `nominal.${key}`, message: "must be a positive integer" });
      }
  }
  const safeArea = input["safeArea"];
  if (safeArea !== undefined) {
    if (!isRecord(safeArea)) details.push({ field: "safeArea", message: "must be an object" });
    else
      for (const key of ["top", "right", "bottom", "left"] as const) {
        const v = safeArea[key];
        if (!isFiniteNumber(v) || v < 0 || v >= 0.5)
          details.push({ field: `safeArea.${key}`, message: "must be within 0..0.5" });
      }
  }
  if (details.length > 0) {
    const versionIssue = details.some((d) => d.field === "protocolVersion");
    throw new CropZeroError(
      versionIssue ? "UNSUPPORTED_PROTOCOL_VERSION" : "INVALID_TARGET",
      "invalid target frame",
      details,
    );
  }
  return input as unknown as TargetFrame;
}

export function validateConstraint(input: unknown): TransformConstraint {
  const details: CropZeroErrorDetail[] = [];
  if (!isRecord(input)) throw new CropZeroError("INVALID_POLICY", "policy must be an object");
  if (!["STRICT", "BALANCED", "MANUAL"].includes(input["mode"] as string))
    details.push({ field: "mode", message: "unknown integrity mode" });
  for (const key of ["mustPreserveRetention", "shouldPreserveRetention", "maxSyntheticArea"] as const) {
    const v = input[key];
    if (!isFiniteNumber(v) || v < 0 || v > 1) details.push({ field: key, message: "must be within 0..1" });
  }
  if (!isFiniteNumber(input["maxUpscale"]) || (input["maxUpscale"] as number) < 1)
    details.push({ field: "maxUpscale", message: "must be >= 1" });
  if (!isFiniteNumber(input["maxSourcePixels"]) || (input["maxSourcePixels"] as number) <= 0)
    details.push({ field: "maxSourcePixels", message: "must be > 0" });
  if (typeof input["allowCanvasExtension"] !== "boolean")
    details.push({ field: "allowCanvasExtension", message: "must be a boolean" });
  if (!EXTENSION_STRATEGIES.includes(input["extensionStrategy"] as never))
    details.push({ field: "extensionStrategy", message: "unknown extension strategy" });
  if (details.length > 0) throw new CropZeroError("INVALID_POLICY", "invalid transform constraint", details);
  return input as unknown as TransformConstraint;
}

export function validateTransformPlan(input: unknown): TransformPlan {
  const details: CropZeroErrorDetail[] = [];
  if (!isRecord(input)) throw new CropZeroError("PLAN_TAMPERED", "plan must be an object");
  assertProtocolVersion(input["protocolVersion"], "protocolVersion", details);
  if (typeof input["planId"] !== "string" || input["planId"].length === 0)
    details.push({ field: "planId", message: "required non-empty string" });
  if (!TRANSFORM_STRATEGIES.includes(input["strategy"] as never))
    details.push({ field: "strategy", message: "unknown strategy" });
  pushRect(details, "sourceRect", input["sourceRect"]);
  const output = input["output"];
  if (!isRecord(output)) details.push({ field: "output", message: "must be an object" });
  else
    for (const key of ["width", "height"] as const) {
      const v = output[key];
      if (!isFiniteNumber(v) || v <= 0 || !Number.isInteger(v))
        details.push({ field: `output.${key}`, message: "must be a positive integer" });
    }
  const placement = input["placement"];
  if (!isRecord(placement)) details.push({ field: "placement", message: "must be an object" });
  else pushRect(details, "placement.dest", placement["dest"]);
  if (!isRecord(input["integrity"])) details.push({ field: "integrity", message: "must be an object" });
  if (details.length > 0) {
    const versionIssue = details.some((d) => d.field === "protocolVersion");
    throw new CropZeroError(
      versionIssue ? "UNSUPPORTED_PROTOCOL_VERSION" : "PLAN_TAMPERED",
      "invalid transform plan",
      details,
    );
  }
  return input as unknown as TransformPlan;
}

export function assertRectWithinUnitSquare(rect: NormalisedRect, field = "rect"): void {
  const details: CropZeroErrorDetail[] = [];
  pushRect(details, field, rect);
  if (details.length > 0) throw new CropZeroError("INVALID_PRESERVATION_MAP", "rect out of bounds", details);
}
