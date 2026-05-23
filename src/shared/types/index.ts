// Centralised shared types used across modules.
export type {
  QuoteRow,
  LineItemRow,
  CommentRow,
  ActionRow,
  VersionRow,
  Material,
  Upgrade,
  Media,
  FullQuote,
} from "@/lib/quotes-db";

export type {
  LibraryCategory,
} from "@/lib/library";

export type {
  BusinessRule,
  QuoteStatus,
  InvoiceStatus,
  JobStatus,
} from "@/modules/business-rules";

export type {
  PricingInput,
  PricingBreakdown,
  InternalRate,
} from "@/modules/pricing";
