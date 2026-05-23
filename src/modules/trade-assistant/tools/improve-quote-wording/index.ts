// Public surface of the "Improve quote wording" assistant tool.
// Each assistant tool exports its own UI + server fn so they remain
// independently modular and can be enabled/removed in isolation.
export { ImproveQuoteWordingDialog } from "./ImproveQuoteWordingDialog";
export { improveQuoteWording } from "./server.functions";
export type {
  ImproveQuoteWordingInput,
  ImproveQuoteWordingResult,
  QuoteSections,
  QuoteSectionKey,
} from "./types";
