/**
 * CropZero Render — renderer interface.
 *
 * The renderer executes a plan; it may never re-plan, re-crop or otherwise
 * mutate the plan it was given. Every derivative renders from the ORIGINAL
 * source — never from another derivative.
 */

import type { PixelSize, RendererIdentity, SourceMimeType, TransformPlan, SourceDescriptor } from "../protocol/types";

export interface RenderSource {
  readonly descriptor: SourceDescriptor;
  /** Opaque, runtime-specific decoded image handle (ImageBitmap, buffer, …). */
  readonly image: unknown;
}

export interface RenderOptions {
  readonly mimeType?: SourceMimeType;
  readonly quality?: number;
  readonly signal?: { readonly aborted: boolean };
}

export interface RenderedImage {
  readonly size: PixelSize;
  readonly mimeType: SourceMimeType;
  /** Bytes/blob handle; never inlined into manifests, logs or analytics. */
  readonly data: unknown;
  readonly renderer: RendererIdentity;
  readonly planId: string;
  readonly outputHash?: string;
  readonly durationMs: number;
}

export interface Renderer {
  readonly identity: RendererIdentity;
  render(source: RenderSource, plan: TransformPlan, options?: RenderOptions): Promise<RenderedImage>;
}
