/** Witness — typed error model. Refuse loudly rather than record a weaker truth. */

export const WITNESS_ERROR_CODES = [
  "UNSUPPORTED_PROTOCOL_VERSION",
  "INVALID_ENTRY",
  "INVALID_ARTIFACT",
  "ORIGINAL_IMMUTABLE",
  "DERIVATIVE_PARENT_INVALID",
  "CHAIN_BROKEN",
  "SIGNATURE_INVALID",
  "IDENTITY_UNAVAILABLE",
  "CRYPTO_UNAVAILABLE",
  "STORE_FAILURE",
  "ARTIFACT_MISSING",
] as const;

export type WitnessErrorCode = (typeof WITNESS_ERROR_CODES)[number];

export interface WitnessErrorDetail {
  readonly field?: string;
  readonly message: string;
}

export class WitnessError extends Error {
  readonly code: WitnessErrorCode;
  readonly details: readonly WitnessErrorDetail[];

  constructor(code: WitnessErrorCode, message: string, details: readonly WitnessErrorDetail[] = []) {
    super(`[${code}] ${message}`);
    this.name = "WitnessError";
    this.code = code;
    this.details = details;
  }

  toJSON(): { code: WitnessErrorCode; message: string; details: readonly WitnessErrorDetail[] } {
    return { code: this.code, message: this.message, details: this.details };
  }
}

export function isWitnessError(value: unknown): value is WitnessError {
  return value instanceof WitnessError;
}
