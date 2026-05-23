// Central source of truth for all pricing rules used across the app.
// Quotes, jobs, business-rules pages, and the pricing formula calculator
// MUST import from here — never hard-code rates, margins, or GST elsewhere.

export const GST_RATE = 0.1; // Australian GST 10%

// -----------------------------------------------------------------------------
// Default margins
// -----------------------------------------------------------------------------
export const PRICING_DEFAULTS = {
  materialsMarginPct: 0.25,        // 25% on top of supplier cost
  quotingAllowancePctOfLabour: 0.075, // 7.5% of labour component
  minQuotingAllowance: 75,         // $ per accepted job
  minNetProfitPct: 0.15,           // <15% requires manual approval
  businessRetentionMinPct: 0.45,   // 45%–60% retention target
  businessRetentionMaxPct: 0.60,
} as const;

// -----------------------------------------------------------------------------
// Internal labour rates (customer charge-out)
// -----------------------------------------------------------------------------
export interface InternalRate {
  role: string;
  rate: string;
  note?: string;
}

export const INTERNAL_RATES: InternalRate[] = [
  { role: "Director / Specialist", rate: "$120/hr + GST", note: "Complex diagnostics, specialist scope, after-hours or emergency callouts." },
  { role: "Lead Installer", rate: "$95/hr + GST", note: "Primary trade work: carpentry, plumbing rough-in, electrical, tiling, roofing." },
  { role: "Assistant / Labourer", rate: "$55/hr + GST", note: "Site prep, clean-up, material handling, support tasks. Billed at charge-out rate, not internal wage." },
  { role: "Roofing / Height / High-Risk", rate: "$130–$150/hr + GST", note: "Height access, harness work, steep pitch, confined space or high-risk trade tasks." },
];

export const MINIMUM_CHARGES: InternalRate[] = [
  { role: "Minimum Job Charge", rate: "$250–$350 + GST", note: "Callout or very small task under 2 hours." },
  { role: "Minimum Half-Day Target", rate: "$500–$700 + GST", note: "Up to 4 hours on site." },
  { role: "Minimum Full-Day (1 lead)", rate: "$900–$1,200 + GST", note: "Full day with one lead installer." },
  { role: "Minimum Full-Day (lead + assistant)", rate: "$1,200–$1,600 + GST", note: "Full day with lead installer plus assistant." },
];

// -----------------------------------------------------------------------------
// Quoting & Sales Allowance
// -----------------------------------------------------------------------------
export const QUOTING_ALLOWANCES: { label: string; amount: string; note?: string }[] = [
  { label: "Default quoting allowance", amount: "7.5% of labour", note: "Standard allocation for quoting, follow-up and admin on every job." },
  { label: "Minimum quoting allowance", amount: "$75", note: "Per accepted job. Applies even when the labour component is very small." },
  { label: "Complex quote / design / scope", amount: "$150–$350", note: "Detailed scopes, design input, multiple site visits, or extensive risk assessment." },
];

// -----------------------------------------------------------------------------
// Installer compensation & vehicle scaling
// -----------------------------------------------------------------------------
export const INSTALLER_PAY_STRUCTURES = [
  "Hourly wage",
  "Day rate",
  "Subcontractor percentage",
  "Labour-only commission",
  "Hybrid base plus performance bonus",
];

export const COMPANY_PROVIDES = [
  "Leads",
  "Brand",
  "Quoting system",
  "Customer communication",
  "Scheduling",
  "Invoicing",
  "Materials coordination",
  "Warranty framework",
  "Business structure",
];

export const INSTALLER_PROVIDES = [
  "Labour",
  "On-site execution",
  "Job photos and records",
  "Customer professionalism",
  "Site cleanliness",
  "Quality control",
];

export const PAY_BANDS: { role: string; rate: string; note?: string }[] = [
  { role: "Employee lead installer", rate: "$35–$50/hr", note: "Depending on skill, licence, independence, and vehicle responsibility." },
  { role: "Subcontractor", rate: "35%–50% of labour revenue", note: "Depending on whether they provide vehicle, tools, insurance, and materials pickup." },
  { role: "Vehicle operator / crew lead", rate: "40%–55% of labour revenue", note: "After materials, hire equipment, and direct job costs are removed." },
];

export const BUSINESS_RETENTION = {
  target: "45%–60% of labour revenue",
  covers: "quoting, admin, acquisition, software, warranty, insurance, vehicles, brand growth, and profit",
} as const;

// -----------------------------------------------------------------------------
// Formula structure shown on Business Rules page
// -----------------------------------------------------------------------------
export const PRICING_LINE_ITEMS: { label: string; description: string }[] = [
  { label: "Direct Materials", description: "Raw supplier cost for all products, fixings and fittings required for the job (ex GST)." },
  { label: "Materials Handling / Procurement Margin", description: "Margin on materials to cover sourcing, ordering, pickup, delivery, storage and waste." },
  { label: "Installer Labour", description: "On-site hours at the installer pay rate. Tracked internally, never shown to the customer." },
  { label: "Business Labour Margin", description: "The uplift between installer pay and the customer charge-out rate. Covers supervision, training and bench time." },
  { label: "Quoting / Sales Commission", description: "Allowance for the time and effort to quote, follow up and win the job. Includes any external lead commission." },
  { label: "Vehicle & Travel Allowance", description: "Fuel, tolls, parking, vehicle wear and travel time to and from the site." },
  { label: "Admin / Insurance / Warranty Allowance", description: "Office overhead, software, scheduling, invoicing, public liability insurance and future callback reserve." },
  { label: "Profit Margin", description: "Return on risk. The business must earn a margin above break-even to fund growth, reserves and reinvestment." },
  { label: "GST", description: "Australian GST at 10%. Shown as a separate line on every quote and invoice." },
];

export const PRICING_GUARDRAILS = [
  "Pricing should never be based only on wages plus materials. Every job must contribute to business overhead, quoting time, vehicles, tools, software, insurance, admin, warranty support, profit, and future growth.",
  "Every quote line carries labour, materials, admin, warranty and profit transparently — no hidden uplifts.",
  "Materials margin defaults to 25%. Anything above must be tagged with a reason on the quote.",
  "Installer pay is never shown to customers. It is tracked internally for job profitability only.",
  "Commission is only applied when the lead source is flagged as commissioned.",
  "Net profit below 15% requires manual approval before the quote can be sent.",
  "All percentages are editable per job, but the defaults are the source of truth.",
];

export const MATERIALS_MARGIN_NOTES = [
  "Default materials margin: 25% on top of supplier cost (ex GST).",
  "Covers sourcing time, supplier runs, pickup, delivery, storage, returns and waste.",
  "Anything above 25% must be tagged on the quote with a reason (e.g. special order, freight, low-volume supplier).",
  "Materials margin is separate from labour margin — never blend the two to disguise pricing.",
  "Customer-supplied materials still attract a handling fee for receiving, checking, storing and warranty risk.",
];
