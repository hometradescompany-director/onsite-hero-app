// Master Service type for the Pricebook Engine.
// Consumed by Quotes, Pricing, SOPs, Trade Assistant tools, Upsells,
// Variations, and future automation. Do not duplicate this shape elsewhere.

export const SERVICE_CATEGORIES = [
  "Roofing",
  "Guttering",
  "Carpentry",
  "Maintenance",
  "Drainage",
  "Pressure Washing",
  "Doors & Screens",
  "Inspections",
  "Restoration",
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export type DifficultyLevel = "Easy" | "Moderate" | "Hard" | "Specialist";
export type RiskLevel = "Low" | "Medium" | "High" | "Very High";

export interface ServiceUpsell {
  id: string;
  title: string;
  description?: string;
  /** Sell price in AUD ex-GST. */
  price: number;
}

export interface ServiceMaterial {
  name: string;
  /** Free-form quantity, e.g. "6 lm", "1 box". */
  qty?: string;
  brand?: string;
}

export interface ServiceSopStep {
  order: number;
  title: string;
  detail?: string;
}

export interface PhotoRequirement {
  stage: "Before" | "During" | "After";
  description: string;
}

export interface Service {
  id: string;
  title: string;
  category: ServiceCategory;

  // Customer-facing / internal copy
  shortDescription: string;
  internalDescription: string;

  // Labour
  /** Hours of the lead installer required. */
  defaultLabourHours: number;
  /** Lead installer charge-out rate $/hr ex-GST. */
  labourRate: number;
  /** Hours of an assistant on site (0 if not required). */
  assistantHours: number;
  /** Assistant charge-out rate $/hr ex-GST. */
  assistantRate: number;

  // Materials
  /** Estimated material cost at supplier price ex-GST. */
  materialAllowance: number;
  /** Margin % added to materialAllowance, e.g. 0.25 = 25%. */
  materialMarginPercent: number;

  // Pricing controls
  /** Floor price ex-GST regardless of computed total. */
  minimumCharge: number;
  /** Optional override sell price ex-GST. If undefined, computed from inputs. */
  recommendedSellPrice?: number;

  // Risk + warranty
  difficultyLevel: DifficultyLevel;
  riskLevel: RiskLevel;
  /** e.g. "12 months", "5 years". */
  warrantyPeriod: string;

  // Scope
  inclusions: string[];
  exclusions: string[];

  // Growth
  upsells: ServiceUpsell[];

  // Delivery
  sopSteps: ServiceSopStep[];
  requiredTools: string[];
  requiredMaterials: ServiceMaterial[];
  photoRequirements: PhotoRequirement[];

  // Meta
  tags: string[];
  active: boolean;
}

export interface ServicePricingBreakdown {
  labourCost: number;
  assistantCost: number;
  materialsCost: number;
  materialsMargin: number;
  subtotal: number;
  appliedMinimum: boolean;
  sellPrice: number;
  gst: number;
  totalIncGst: number;
}
