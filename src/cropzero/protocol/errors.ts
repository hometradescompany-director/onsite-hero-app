/**
 * CropZero — typed error model. Never silently degrade from semantic
 * preservation to a destructive crop: raise or classify instead.
 */

export const CROPZERO_ERROR_CODES = [
  "UNSUPPORTED_IMAGE",
  "INVALID_SOURCE",
  "INVALID_TARGET",
  "INVALID_PRESERVATION_MAP",
  "INVALID_POLICY",
  "UNSUPPORTED_PROTOCOL_VERSION",
  "DECODE_FAILURE",
  "MEMORY_LIMIT",
  "NO_SAFE_TRANSFORM",
  "PROTECTED_REGION_LOSS",
  "DETECTOR_UNAVAILABLE",
  "RENDER_FAILURE",
  "PLAN_TAMPERED",
  "CANCELLED",
] as const;

export type CropZeroErrorCode = (typeof CROPZERO_ERROR_CODES)[number];

export interface CropZeroErrorDetail {
  readonly field?: string;
  readonly message: string;
}

export class CropZeroError extends Error {
  readonly code: CropZeroErrorCode;
  readonly details: readonly CropZeroErrorDetail[];

  constructor(code: CropZeroErrorCode, message: string, details: readonly CropZeroErrorDetail[] = []) {
    super(`[${code}] ${message}`);
    this.name = "CropZeroError";
    this.code = code;
    this.details = details;
  }

  toJSON(): { code: CropZeroErrorCode; message: string; details: readonly CropZeroErrorDetail[] } {
    return { code: this.code, message: this.message, details: this.details };
  }
}

export function isCropZeroError(value: unknown): value is CropZeroError {
  return value instanceof CropZeroError;
}
