// Holons — sector vocabulary and template shape.
//
// Owns: the twelve sector headings and the type of a template record.
// Knows: nothing about individual identities. The roster of founding
// templates lives in ./taxonomy, which only server code and tests load, so
// screens can name a sector without carrying the registry.

import type { HolonStage } from "./stages";

export type HolonSectorId =
  | "construction-delivery"
  | "building-services"
  | "design-engineering-property"
  | "trade-business-operations"
  | "ai-software-data"
  | "security-governance-evidence"
  | "enterprise-delivery"
  | "public-administration"
  | "logistics-field-operations"
  | "ecology-land-stewardship"
  | "care-learning-workforce"
  | "civilisational-memory";

export type HolonTemplate = {
  /** Founding registry number, 1..187. Stable address within this seed. */
  number: number;
  identityKey: string;
  displayName: string;
  sector: HolonSectorId;
  /** Sub-branch, used by Sector 12. */
  branch?: string;
  /** Historical names this identity has been published under. */
  historicalAliases?: string[];
  /** Always `template` in this pass. Promotion requires separate evidence. */
  maturityState: HolonStage;
};

export type HolonSector = {
  id: HolonSectorId;
  number: number;
  title: string;
  /** Count asserted by the seed; verified against the data in tests. */
  declaredCount: number;
};

export const HOLON_SECTORS: HolonSector[] = [
  { id: "construction-delivery", number: 1, title: "Construction delivery and core site trades", declaredCount: 32 },
  { id: "building-services", number: 2, title: "Building services, maintenance and specialist trades", declaredCount: 24 },
  { id: "design-engineering-property", number: 3, title: "Design, engineering, property and Homeflow", declaredCount: 16 },
  { id: "trade-business-operations", number: 4, title: "Trade business and commercial operations", declaredCount: 16 },
  { id: "ai-software-data", number: 5, title: "AI, software, data and digital product", declaredCount: 24 },
  { id: "security-governance-evidence", number: 6, title: "Cybersecurity, governance, safety and evidence", declaredCount: 12 },
  { id: "enterprise-delivery", number: 7, title: "Enterprise, sales, partnerships and delivery", declaredCount: 10 },
  { id: "public-administration", number: 8, title: "Public administration and institutional memory", declaredCount: 10 },
  { id: "logistics-field-operations", number: 9, title: "Logistics, supply and field operations", declaredCount: 8 },
  { id: "ecology-land-stewardship", number: 10, title: "Ecology, water and land stewardship", declaredCount: 8 },
  { id: "care-learning-workforce", number: 11, title: "Care, learning and workforce development", declaredCount: 8 },
  { id: "civilisational-memory", number: 12, title: "Civilisational Memory and Wisdom", declaredCount: 19 },
];

export function identityKeyFor(displayName: string): string {
  return displayName
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
