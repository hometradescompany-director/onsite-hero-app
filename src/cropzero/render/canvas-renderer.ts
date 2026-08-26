/**
 * CropZero Render — browser canvas renderer.
 *
 * Uses only platform-native image facilities (ImageBitmap / OffscreenCanvas /
 * Canvas). No framework, no network, no vendor SDK.
 */

import { CropZeroError } from "../protocol/errors";
import type { RendererIdentity, SourceMimeType, TransformPlan } from "../protocol/types";
import { compileRenderOps, type RenderOps } from "./ops";
import type { RenderedImage, Renderer, RenderOptions, RenderSource } from "./renderer";

export const CANVAS_RENDERER_IDENTITY: RendererIdentity = {
  rendererId: "cropzero-canvas",
  version: "0.1.0",
};

type AnyCanvas = { getContext(id: "2d"): unknown; width: number; height: number };

function createCanvas(width: number, height: number): AnyCanvas {
  const g = globalThis as unknown as {
    OffscreenCanvas?: new (w: number, h: number) => AnyCanvas;
    document?: { createElement(tag: string): AnyCanvas };
  };
  if (typeof g.OffscreenCanvas === "function") return new g.OffscreenCanvas(width, height);
  if (g.document) {
    const canvas = g.document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  throw new CropZeroError("RENDER_FAILURE", "no canvas implementation available in this runtime");
}

function paintExtension(ctx: CanvasRenderingContext2D, ops: RenderOps, image: CanvasImageSource): void {
  const { canvas, src, dest, extension } = ops;
  if (!extension) return;
  const strategy = extension.strategy;
  if (strategy === "BLURRED_SOURCE") {
    ctx.save();
    ctx.filter = "blur(28px)";
    const scale = Math.max(canvas.width / dest.width, canvas.height / dest.height) * 1.15;
    const w = dest.width * scale;
    const h = dest.height * scale;
    ctx.drawImage(image, src.x, src.y, src.width, src.height, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    ctx.restore();
    return;
  }
  if (strategy === "MIRRORED_EDGE" || strategy === "REPEATED_EDGE") {
    ctx.save();
    const flip = strategy === "MIRRORED_EDGE";
    // Fill the padded bands by projecting the nearest source edge outward.
    const bands: Array<{ dx: number; dy: number; dw: number; dh: number }> = [
      { dx: 0, dy: 0, dw: canvas.width, dh: dest.y },
      { dx: 0, dy: dest.y + dest.height, dw: canvas.width, dh: canvas.height - (dest.y + dest.height) },
      { dx: 0, dy: 0, dw: dest.x, dh: canvas.height },
      { dx: dest.x + dest.width, dy: 0, dw: canvas.width - (dest.x + dest.width), dh: canvas.height },
    ];
    for (const band of bands) {
      if (band.dw <= 0 || band.dh <= 0) continue;
      if (flip) {
        ctx.translate(band.dx + band.dw / 2, band.dy + band.dh / 2);
        ctx.scale(band.dh > band.dw ? -1 : 1, band.dh > band.dw ? 1 : -1);
        ctx.drawImage(image, src.x, src.y, src.width, src.height, -band.dw / 2, -band.dh / 2, band.dw, band.dh);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      } else {
        ctx.drawImage(image, src.x, src.y, src.width, src.height, band.dx, band.dy, band.dw, band.dh);
      }
    }
    ctx.restore();
    return;
  }
  // Deterministic solid fills.
  ctx.save();
  ctx.fillStyle = strategy === "NEUTRAL_BACKGROUND" ? "#0b0f14" : "#12181f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

export class CanvasRenderer implements Renderer {
  readonly identity = CANVAS_RENDERER_IDENTITY;

  async render(source: RenderSource, plan: TransformPlan, options: RenderOptions = {}): Promise<RenderedImage> {
    if (options.signal?.aborted) throw new CropZeroError("CANCELLED", "render cancelled before start");
    const started = Date.now();
    const ops = compileRenderOps(source.descriptor, plan);
    const mimeType: SourceMimeType = options.mimeType ?? source.descriptor.mimeType;

    const canvas = createCanvas(ops.canvas.width, ops.canvas.height);
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | null;
    if (!ctx) throw new CropZeroError("RENDER_FAILURE", "2d context unavailable");
    const image = source.image as CanvasImageSource;

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, ops.canvas.width, ops.canvas.height);
    paintExtension(ctx, ops, image);
    ctx.drawImage(image, ops.src.x, ops.src.y, ops.src.width, ops.src.height, ops.dest.x, ops.dest.y, ops.dest.width, ops.dest.height);

    if (options.signal?.aborted) throw new CropZeroError("CANCELLED", "render cancelled during execution");

    const convert = (canvas as unknown as { convertToBlob?: (o: unknown) => Promise<Blob>; toBlob?: (cb: (b: Blob | null) => void, t: string, q?: number) => void });
    let data: unknown;
    if (typeof convert.convertToBlob === "function") {
      data = await convert.convertToBlob({ type: mimeType, quality: options.quality ?? 0.92 });
    } else if (typeof convert.toBlob === "function") {
      data = await new Promise<Blob>((resolve, reject) =>
        convert.toBlob!(
          (blob) => (blob ? resolve(blob) : reject(new CropZeroError("RENDER_FAILURE", "encoder returned no data"))),
          mimeType,
          options.quality ?? 0.92,
        ),
      );
    } else {
      throw new CropZeroError("RENDER_FAILURE", "runtime cannot encode canvas output");
    }

    return {
      size: ops.canvas,
      mimeType,
      data,
      renderer: this.identity,
      planId: plan.planId,
      durationMs: Date.now() - started,
    };
  }
}
