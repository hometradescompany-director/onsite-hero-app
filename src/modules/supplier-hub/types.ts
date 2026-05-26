// Supplier Hub – PowerPass Connect (scaffold).
//
// Designed as the foundation for a future supplier-intelligence ecosystem.
// All types are intentionally extensible — fields not yet wired (real API
// data, AI signals, accounting hooks) live as optional properties so they
// can be filled in without rewriting consumers.
import type { CellBase } from "@/modules/cellular-dbms";

export type SupplierTier = "Standard" | "Trade" | "Trade Plus" | "Commercial";

export type SupplierCategory =
  | "Hardware"
  | "Roofing"
  | "Plumbing"
  | "Timber"
  | "Landscape"
  | "Building Supplies"
  | "Electrical"
  | "Other";

export interface SupplierBranch {
  id: string;
  name: string;
  address: string;
  phone?: string;
  hours?: string;
}

export interface SupplierContact {
  id: string;
  name: string;
  role: string;
  email?: string;
  phone?: string;
  preferred?: boolean;
}

export interface SupplierSavedProduct {
  id: string;
  name: string;
  sku?: string;
  unit?: string;
  estimatedPrice?: number;
  pinned?: boolean;
  category?: string;
}

export interface SupplierShortcut {
  id: string;
  label: string;
  url: string;
  kind: "portal" | "category" | "product" | "orders";
}

export interface SupplierProfile extends CellBase {
  kind: "VendorCell";
  logoInitials: string;       // placeholder while no logo assets
  accentColor?: string;       // optional brand tint (semantic token name)
  categories: SupplierCategory[];
  tier: SupplierTier;
  accountNumber?: string;
  branches: SupplierBranch[];
  contacts: SupplierContact[];
  savedProducts: SupplierSavedProduct[];
  shortcuts: SupplierShortcut[];
  hasPowerPass?: boolean;      // Bunnings-specific flag, used by launch panel
  webPortalUrl?: string;
  mobileAppScheme?: string;    // e.g. "powerpass://" — attempted before web fallback
  tradeDiscountNote?: string;
  monthlySpendEstimate?: number;
  lastOrderAt?: string;
}

// ---- Wishlist engine ---------------------------------------------------

export type WishlistTrade =
  | "Roofing"
  | "Plumbing"
  | "Carpentry"
  | "Drainage"
  | "Electrical"
  | "Landscaping"
  | "Maintenance"
  | "General";

export type WishlistItemStatus =
  | "Draft"
  | "Quoted"
  | "Ordered"
  | "Collected"
  | "Delivered"
  | "Installed";

export type WishlistUrgency = "Low" | "Standard" | "High" | "Urgent";

export interface WishlistItem {
  id: string;
  name: string;
  brand?: string;
  quantity: number;
  unit?: string;
  estimatedUnitPrice?: number;
  urgency: WishlistUrgency;
  status: WishlistItemStatus;
  supplierId?: string;
  notes?: string;
}

export interface WishlistList {
  id: string;
  title: string;
  trade: WishlistTrade;
  jobId?: string;
  jobTitle?: string;
  supplierId?: string;
  createdAt: string;
  items: WishlistItem[];
}

// ---- Procurement / orders ---------------------------------------------

export type ProcurementOrderStatus =
  | "Draft"
  | "Sent"
  | "Confirmed"
  | "In Transit"
  | "Delivered"
  | "Delayed"
  | "Cancelled";

export interface ProcurementOrder {
  id: string;
  reference: string;
  supplierId: string;
  jobId?: string;
  jobTitle?: string;
  status: ProcurementOrderStatus;
  total: number;
  createdAt: string;
  etaAt?: string;
  itemCount: number;
  trackingNote?: string;
}

// ---- Supplier communication --------------------------------------------

export type CommsChannel = "Call" | "Email" | "SMS" | "Portal Note" | "In Person";

export interface CommsEntry {
  id: string;
  supplierId: string;
  contactId?: string;
  channel: CommsChannel;
  at: string;
  summary: string;
  direction: "in" | "out";
}

// ---- Analytics (mock) --------------------------------------------------

export interface SpendBucket {
  label: string;
  value: number;
}
