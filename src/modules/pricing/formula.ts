// Reusable pricing formula calculator.
// Single implementation used by Quotes, Jobs, and the Business Rules page so
// changing a default in shared/config/pricing.ts updates every consumer.

import {
  GST_RATE,
  PRICING_DEFAULTS,
} from "@/shared/config/pricing";

export interface PricingInput {
  /** Supplier cost of materials, ex GST. */
  directMaterials: number;
  /** Installer pay cost for on-site hours (internal cost, not charge-out). */
  installerLabourCost: number;
  /** Customer charge-out for labour (before margin uplifts). */
  labourChargeOut: number;
  /** Vehicle and travel allowance. */
  vehicleAllowance?: number;
  /** Admin / insurance / warranty allowance. */
  adminAllowance?: number;
  /** Target profit margin as a decimal (e.g. 0.15 for 15%). */
  profitMarginPct?: number;
  /** Override materials margin (defaults to PRICING_DEFAULTS.materialsMarginPct). */
  materialsMarginPct?: number;
  /** Override quoting allowance percentage of labour. */
  quotingAllowancePct?: number;
  /** Whether this job carries a sales commission. */
  commissionPct?: number;
}

export interface PricingBreakdown {
  directMaterials: number;
  materialsMargin: number;
  installerLabour: number;
  businessLabourMargin: number;
  quotingAllowance: number;
  salesCommission: number;
  vehicleAllowance: number;
  adminAllowance: number;
  profit: number;
  subtotalExGst: number;
  gst: number;
  total: number;
  /** Net margin as a decimal of subtotalExGst — used for guardrail warnings. */
  netMarginPct: number;
  /** True if below the configured minimum net profit and needs approval. */
  requiresApproval: boolean;
}

export function calculatePricing(input: PricingInput): PricingBreakdown {
  const {
    directMaterials,
    installerLabourCost,
    labourChargeOut,
    vehicleAllowance = 0,
    adminAllowance = 0,
    profitMarginPct = PRICING_DEFAULTS.minNetProfitPct,
    materialsMarginPct = PRICING_DEFAULTS.materialsMarginPct,
    quotingAllowancePct = PRICING_DEFAULTS.quotingAllowancePctOfLabour,
    commissionPct = 0,
  } = input;

  const materialsMargin = directMaterials * materialsMarginPct;
  const businessLabourMargin = Math.max(0, labourChargeOut - installerLabourCost);
  const rawQuoting = labourChargeOut * quotingAllowancePct;
  const quotingAllowance = Math.max(rawQuoting, PRICING_DEFAULTS.minQuotingAllowance);
  const salesCommission = labourChargeOut * commissionPct;

  const baseCosts =
    directMaterials +
    materialsMargin +
    installerLabourCost +
    businessLabourMargin +
    quotingAllowance +
    salesCommission +
    vehicleAllowance +
    adminAllowance;

  const profit = baseCosts * profitMarginPct;
  const subtotalExGst = baseCosts + profit;
  const gst = subtotalExGst * GST_RATE;
  const total = subtotalExGst + gst;
  const netMarginPct = subtotalExGst > 0 ? profit / subtotalExGst : 0;

  return {
    directMaterials,
    materialsMargin,
    installerLabour: installerLabourCost,
    businessLabourMargin,
    quotingAllowance,
    salesCommission,
    vehicleAllowance,
    adminAllowance,
    profit,
    subtotalExGst,
    gst,
    total,
    netMarginPct,
    requiresApproval: netMarginPct < PRICING_DEFAULTS.minNetProfitPct,
  };
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 2,
  }).format(value);
}
