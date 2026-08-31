// Atlas secret bootstrap — public barrel (pure only).
// Server modules (*.server.ts) are deliberately NOT re-exported: no browser
// code may reach root or derived secret material.

export * from "./types";
export {
  SECRET_DESCRIPTORS,
  SECRET_DESCRIPTORS_BY_ID,
  descriptor,
  descriptorsByClass,
  isDerivable,
} from "./registry";
export { buildSecretReceipt, verifySecretReceipt, containsSecretValue, isFingerprint } from "./receipts";
export type { ReceiptInput } from "./receipts";
