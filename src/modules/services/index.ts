// Service / Pricebook module — single source of truth for service templates.
//
// Architectural rules:
//   - All consumers (quotes, pricing, SOPs, Trade Assistant, upsells,
//     variations, automations) must read services from this module.
//   - Do NOT hard-code labour rates, margins, or scope inside quote pages.
//   - Pricing math always goes through `computeServicePricing`.
//   - Data source is mock-local today; swap inside `hooks/use-services`
//     when the DB lands — no consumer changes required.

export * from "./types";
export * from "./lib/pricing";
export * from "./hooks/use-services";
export { MOCK_SERVICES } from "./data/services.mock";

export { ServiceCard } from "./components/ServiceCard";
export { ServiceDetailView } from "./components/ServiceDetailView";
export { ServicePricingSummary } from "./components/ServicePricingSummary";
export { ServiceSopSection } from "./components/ServiceSopSection";

// Legacy re-exports (kept so existing imports of @/lib/library and
// @/lib/templates via this module still resolve). Remove once migrated.
export * from "@/lib/library";
export * from "@/lib/templates";
