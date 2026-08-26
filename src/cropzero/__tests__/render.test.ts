import { describe, expect, it } from "vitest";
import { compileRenderOps } from "../render/ops";
import { CANVAS_RENDERER_IDENTITY } from "../render/canvas-renderer";
import { sniffMimeType, describeFile } from "../render/decode";
import { plan } from "../core/planner";
import { BALANCED_POLICY } from "../core/policy";
import { isCropZeroError } from "../protocol/errors";
import { customAspectFrame } from "../adapters/presets/generic-frames";
import { CENTRED_SUBJECT_FIXTURE, TWO_SUBJECT_FIXTURE, makeSource } from "../conformance/fixtures";

const SQUARE = customAspectFrame("t_square", 1, 1);
const VERTICAL = customAspectFrame("t_vertical", 9, 16);

describe("CropZero render compilation", () => {
  it("compiles a plan into integer pixel operations inside the source bounds", () => {
    const p = plan({ source: CENTRED_SUBJECT_FIXTURE.source, preservationMap: CENTRED_SUBJECT_FIXTURE.preservationMap, target: SQUARE });
    const ops = compileRenderOps(CENTRED_SUBJECT_FIXTURE.source, p);
    expect(Number.isInteger(ops.canvas.width)).toBe(true);
    expect(Number.isInteger(ops.canvas.height)).toBe(true);
    expect(ops.src.x).toBeGreaterThanOrEqual(0);
    expect(ops.src.x + ops.src.width).toBeLessThanOrEqual(CENTRED_SUBJECT_FIXTURE.source.width);
    expect(ops.src.y + ops.src.height).toBeLessThanOrEqual(CENTRED_SUBJECT_FIXTURE.source.height);
  });

  it("keeps destination inside the output canvas", () => {
    const p = plan({
      source: TWO_SUBJECT_FIXTURE.source,
      preservationMap: TWO_SUBJECT_FIXTURE.preservationMap,
      target: VERTICAL,
      policy: BALANCED_POLICY,
    });
    const ops = compileRenderOps(TWO_SUBJECT_FIXTURE.source, p);
    expect(ops.dest.x).toBeGreaterThanOrEqual(0);
    expect(ops.dest.x + ops.dest.width).toBeLessThanOrEqual(ops.canvas.width);
    expect(ops.dest.y + ops.dest.height).toBeLessThanOrEqual(ops.canvas.height);
  });

  it("refuses a plan that belongs to another source", () => {
    const p = plan({ source: CENTRED_SUBJECT_FIXTURE.source, preservationMap: CENTRED_SUBJECT_FIXTURE.preservationMap, target: SQUARE });
    try {
      compileRenderOps(makeSource("czs_other", 4000, 2250), p);
      throw new Error("expected refusal");
    } catch (error) {
      expect(isCropZeroError(error)).toBe(true);
    }
  });

  it("declares a stable renderer identity", () => {
    expect(CANVAS_RENDERER_IDENTITY.rendererId).toBeTruthy();
    expect(CANVAS_RENDERER_IDENTITY.version).toBeTruthy();
  });

  it("sniffs supported formats and refuses unknown or truncated bytes", () => {
    const pad = (head: readonly number[]) => new Uint8Array([...head, ...new Array(16 - head.length).fill(0)]);
    expect(sniffMimeType(pad([0xff, 0xd8, 0xff]))).toBe("image/jpeg");
    expect(sniffMimeType(pad([0x89, 0x50, 0x4e, 0x47]))).toBe("image/png");
    const webp = pad([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(sniffMimeType(webp)).toBe("image/webp");
    expect(sniffMimeType(pad([0x00, 0x01, 0x02, 0x03]))).toBeNull();
    // Truncated header must not be guessed.
    expect(sniffMimeType(new Uint8Array([0xff, 0xd8, 0xff]))).toBeNull();
  });

  it("describes a file into a protocol source descriptor", () => {
    const descriptor = describeFile({ sourceId: "czs_file", width: 100, height: 50, mimeType: "image/png", byteSize: 1234 });
    expect(descriptor.sourceId).toBe("czs_file");
    expect(descriptor.width).toBe(100);
  });
});
