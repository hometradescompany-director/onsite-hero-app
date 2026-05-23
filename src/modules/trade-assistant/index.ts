// Trade Assistant module.
//
// Activation policy (do not relax without explicit approval):
//   - The assistant never writes to data autonomously.
//   - Every tool must generate a draft for human review.
//   - The user must explicitly Accept before any change is saved or sent.
//   - Pricing and business-rule logic always come from `@/modules/pricing`
//     and `@/modules/business-rules` — never re-derived by the AI.
//
// Each tool lives under ./tools/<tool-name>/ and is independently modular.
// Do NOT bundle tools together or share prompt state across them.
export * as ImproveQuoteWording from "./tools/improve-quote-wording";
