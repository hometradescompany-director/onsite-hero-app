import { describe, expect, it } from "vitest";
import { canonicalJson, stableDigest } from "../protocol/hash";
import { isCropZeroError } from "../protocol/errors";
import { isSupportedProtocolVersion, PROTOCOL_VERSION } from "../protocol/version";
import { validatePreservationMap, validateSourceDescriptor, validateTargetFrame } from "../protocol/validate";
import { makeMap, makeSource, region } from "../conformance/fixtures";
import { GENERIC_FRAMES } from "../adapters/presets/generic-frames";

describe("CropZero protocol", () => {
  it("declares an explicit version and rejects unknown ones", () => {
    expect(isSupportedProtocolVersion(PROTOCOL_VERSION)).toBe(true);
    expect(isSupportedProtocolVersion("cropzero/99.0")).toBe(false);
    expect(isSupportedProtocolVersion(undefined)).toBe(false);
  });

  it("hashes canonically regardless of key order", () => {
    expect(canonicalJson({ b: 1, a: 2 })).toBe(canonicalJson({ a: 2, b: 1 }));
    expect(stableDigest({ a: 1 })).toBe(stableDigest({ a: 1 }));
    expect(stableDigest({ a: 1 })).not.toBe(stableDigest({ a: 2 }));
  });

  it("validates a well-formed source, map and frame", () => {
    const source = makeSource("czs_ok", 1000, 500);
    expect(() => validateSourceDescriptor(source)).not.toThrow();
    expect(() => validatePreservationMap(makeMap("czs_ok", []), source)).not.toThrow();
    expect(() => validateTargetFrame(GENERIC_FRAMES[0]!)).not.toThrow();
  });

  it("fails closed on out-of-range geometry", () => {
    const source = makeSource("czs_bad", 1000, 500);
    try {
      validatePreservationMap(
        makeMap("czs_bad", [region("r", { x: 0.9, y: 0, w: 0.5, h: 0.5 }, "MUST_PRESERVE")]),
        source,
      );
      throw new Error("expected refusal");
    } catch (error) {
      expect(isCropZeroError(error)).toBe(true);
    }
  });

  it("refuses a preservation map bound to another source", () => {
    const source = makeSource("czs_a", 1000, 500);
    try {
      validatePreservationMap(makeMap("czs_b", []), source);
      throw new Error("expected refusal");
    } catch (error) {
      expect(isCropZeroError(error)).toBe(true);
    }
  });

  it("refuses non-positive source dimensions", () => {
    expect(() => validateSourceDescriptor(makeSource("czs_zero", 0, 100))).toThrow();
  });
});
