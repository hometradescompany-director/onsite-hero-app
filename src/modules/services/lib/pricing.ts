// Pricing helpers for the Service / Pricebook Engine.
// Pure functions — no React, no I/O. Use these from quotes, the Trade
// Assistant, automations, and reporting. Never re-implement this logic inline.
import { GST_RATE } from "@/shared/config/pricing";
import type { Service, ServicePricingBreakdown } from "../types";

/**
 * Compute the recommended sell price + breakdown for a service.
 * If `service.recommendedSellPrice` is set it overrides the computed sell
 * price; the minimum charge still applies as a floor.
 */
export function computeServicePricing(service: Service): ServicePricingBreakdown {
  const labourCost = round2(service.defaultLabourHours * service.labourRate);
  const assistantCost = round2(service.assistantHours * service.assistantRate);
  const materialsCost = round2(service.materialAllowance);
  const materialsMargin = round2(materialsCost * service.materialMarginPercent);

  const computedSubtotal = round2(labourCost + assistantCost + materialsCost + materialsMargin);
  const baseSell = service.recommendedSellPrice ?? computedSubtotal;

  const appliedMinimum = baseSell < service.minimumCharge;
  const sellPrice = round2(appliedMinimum ? service.minimumCharge : baseSell);
  const gst = round2(sellPrice * GST_RATE);

  return {
    labourCost,
    assistantCost,
    materialsCost,
    materialsMargin,
    subtotal: computedSubtotal,
    appliedMinimum,
    sellPrice,
    gst,
    totalIncGst: round2(sellPrice + gst),
  };
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 0,
  }).format(value);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
