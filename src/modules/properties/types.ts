// Property cell — first-class entity. A site where work happens.
// Customers come and go (ownership change, married names); the property persists.
export type PropertyComponentKind =
  | "roof" | "gutters" | "downpipes" | "decks" | "exterior_paint"
  | "windows" | "doors" | "plumbing" | "drainage" | "electrical" | "hvac";

export const PROPERTY_COMPONENT_KINDS: PropertyComponentKind[] = [
  "roof", "gutters", "downpipes", "decks", "exterior_paint",
  "windows", "doors", "plumbing", "drainage", "electrical", "hvac",
];

export type PropertyComponentCondition = "excellent" | "good" | "fair" | "poor" | "critical" | "unknown";
export type PropertyRiskLevel = "low" | "medium" | "high" | "critical" | "unknown";
export type CustomerPropertyRole = "owner" | "previous_owner" | "tenant" | "property_manager";

export interface PropertyRow {
  id: string;
  address_line1: string;
  address_line2: string | null;
  suburb: string | null;
  state: string | null;
  postcode: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  property_type: string | null;
  construction_year: number | null;
  storeys: number | null;
  roof_type: string | null;
  wall_type: string | null;
  ownership_status: string | null;
  notes: string | null;
  address_hash: string;
  created_at: string;
  updated_at: string;
}

export interface CustomerPropertyRow {
  id: string;
  customer_id: string;
  property_id: string;
  role: CustomerPropertyRole;
  is_primary: boolean;
  valid_from: string | null;
  valid_to: string | null;
  notes: string | null;
}

export interface PropertyComponentRow {
  id: string;
  property_id: string;
  component: PropertyComponentKind;
  condition: PropertyComponentCondition | null;
  risk_level: PropertyRiskLevel | null;
  last_inspection_at: string | null;
  last_service_at: string | null;
  notes: string | null;
  photos: unknown[];
}

export type TimelineJson = string | number | boolean | null | { [k: string]: TimelineJson } | TimelineJson[];

export interface PropertyTimelineEntry {
  id: string;
  at: string;
  kind: string;          // event name e.g. quote.accepted, job.completed, document.committed
  pillar: string;
  cellKind: string | null;
  cellId: string | null;
  label: string;
  payload: { [k: string]: TimelineJson };
}

export function formatPropertyAddress(p: Pick<PropertyRow, "address_line1" | "suburb" | "state" | "postcode">): string {
  return [p.address_line1, p.suburb, [p.state, p.postcode].filter(Boolean).join(" ")]
    .filter((x) => x && String(x).trim().length > 0).join(", ");
}

// ---- Property Assets (registry of physical things at a property) -----------
export type PropertyAssetCategory =
  | "roofing" | "gutters" | "solar" | "hws" | "plumbing"
  | "electrical" | "exterior" | "interior" | "other";

export const PROPERTY_ASSET_CATEGORIES: PropertyAssetCategory[] = [
  "roofing","gutters","solar","hws","plumbing","electrical","exterior","interior","other",
];

export interface PropertyAssetRow {
  id: string;
  property_id: string;
  category: PropertyAssetCategory;
  name: string;
  subtype: string | null;
  brand: string | null;
  model: string | null;
  serial: string | null;
  attributes: { [k: string]: TimelineJson };
  installed_at: string | null;

  warranty_until: string | null;
  last_inspection_at: string | null;
  last_service_at: string | null;
  condition: string | null;
  notes: string | null;
  photos: TimelineJson[];
  created_at: string;

  updated_at: string;
}

