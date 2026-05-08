import type { ServiceCategory } from "./store";

export type MessageTemplate = {
  id: string;
  title: string;
  description: string;
  body: string;
};

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: "deposit",
    title: "Deposit request",
    description: "Send a friendly deposit request with payment details.",
    body:
`Hi {{name}}, thanks for choosing Home Trades Co.

To lock in your booking for {{job}}, please transfer the {{depositPct}}% deposit of {{deposit}}.

BSB: 062-000  Acc: 1234 5678  Ref: {{ref}}

Once received we'll confirm your start date. Cheers — Home Trades Co.`,
  },
  {
    id: "reschedule",
    title: "Reschedule",
    description: "Notify the customer of a change in start time.",
    body:
`Hi {{name}}, quick update on {{job}}.

We need to push your start to {{newDate}} due to {{reason}}. Apologies for the change — we'll be there first thing and keep you posted.

— Home Trades Co.`,
  },
  {
    id: "supplier-delay",
    title: "Supplier delay",
    description: "Let the customer know materials are delayed.",
    body:
`Hi {{name}}, our supplier has flagged a short delay on materials for {{job}}.

New ETA on site: {{newDate}}. We'll lock the install the moment stock lands and let you know 24h ahead.

Thanks for your patience — Home Trades Co.`,
  },
  {
    id: "thanks",
    title: "Quote acceptance — thanks",
    description: "Thank the customer after they accept a quote.",
    body:
`Thanks {{name}} — really appreciate you choosing Home Trades Co for {{job}}.

Next steps:
1. Deposit of {{deposit}} (details to follow)
2. We'll confirm your start date within 24h
3. Any questions, just reply to this message

Looking forward to it. — Home Trades Co.`,
  },
];

export type PricingTemplate = {
  category: ServiceCategory;
  items: { description: string; price: number }[];
  included: string;
  conditions: string;
  warranty: string;
};

export const PRICING_TEMPLATES: PricingTemplate[] = [
  {
    category: "Roofing",
    items: [
      { description: "Tile re-bedding & pointing (per m)", price: 95 },
      { description: "Replace broken tile (each)", price: 65 },
      { description: "Ridge cap replacement (per m)", price: 110 },
      { description: "Roof inspection & report", price: 280 },
    ],
    included: "Site inspection, all materials, removal of old materials, leave site clean.",
    conditions: "Safe roof access required. Asbestos & structural repairs quoted separately.",
    warranty: "12-month workmanship warranty. Materials per manufacturer (up to 10 years).",
  },
  {
    category: "Guttering",
    items: [
      { description: "Colorbond gutter supply & install (per m)", price: 85 },
      { description: "Downpipe replacement (each)", price: 180 },
      { description: "Gutter clean & flush", price: 280 },
      { description: "Leaf guard install (per m)", price: 55 },
    ],
    included: "Removal of old gutter, supply & install new gutter and downpipes, full site clean-up.",
    conditions: "Standard single-storey access. Scaffold or EWP quoted separately if required.",
    warranty: "12-month workmanship warranty. 10-year manufacturer warranty on Colorbond.",
  },
  {
    category: "Plumbing",
    items: [
      { description: "Tap replacement (each)", price: 180 },
      { description: "Toilet suite supply & install", price: 650 },
      { description: "Hot water unit replacement", price: 1850 },
      { description: "Blocked drain — jet & camera", price: 420 },
    ],
    included: "All labour, standard fittings, removal of old fixtures, leak test on completion.",
    conditions: "Premium fixtures or wall/floor repairs not included. Pricing assumes accessible isolation valves.",
    warranty: "12-month workmanship warranty. Manufacturer warranty on all parts.",
  },
  {
    category: "Feature walls",
    items: [
      { description: "VJ panel feature wall (per m²)", price: 165 },
      { description: "Battened timber wall (per m²)", price: 220 },
      { description: "Painted accent wall", price: 480 },
    ],
    included: "Surface prep, supply & install of materials, finish coat, site clean-up.",
    conditions: "Walls must be plumb & free of damage. Electrical relocation not included.",
    warranty: "12-month workmanship warranty.",
  },
  {
    category: "Carpentry",
    items: [
      { description: "Internal door supply & install", price: 380 },
      { description: "Skirting & architraves (per m)", price: 28 },
      { description: "Custom shelving (per linear m)", price: 220 },
      { description: "Deck board replacement (per m²)", price: 145 },
    ],
    included: "Materials, fixings, installation, site clean-up. Paint-ready finish unless noted.",
    conditions: "Painting & staining quoted separately. Hardwood upgrades available on request.",
    warranty: "12-month workmanship warranty.",
  },
  {
    category: "Maintenance",
    items: [
      { description: "Half-day handyman (4h)", price: 480 },
      { description: "Full-day handyman (8h)", price: 880 },
      { description: "Door adjustment / latch repair", price: 145 },
      { description: "Wall patch & paint (per patch)", price: 180 },
    ],
    included: "Labour, standard consumables, basic materials up to $50, site clean-up.",
    conditions: "Materials over $50 charged at cost + 10%. Scope confirmed on arrival.",
    warranty: "90-day workmanship warranty on all repairs.",
  },
];

export const fillTemplate = (body: string, vars: Record<string, string>) =>
  body.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `{{${k}}}`);
