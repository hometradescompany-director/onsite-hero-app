// Vendors / Procurement module — scaffold only.
// Wraps the VendorCell from the Cellular DBMS and adds a lightweight
// Wishlist for items we want to procure. No supplier API integration yet.
import type { CellBase } from "@/modules/cellular-dbms";

export type VendorCategory =
  | "Roofing"
  | "Plumbing"
  | "Timber"
  | "Hardware"
  | "Paint"
  | "Tools"
  | "Other";

export interface VendorCell extends CellBase {
  kind: "VendorCell";
  supplierName: string;
  branch?: string;
  salesRepName?: string;
  salesRepEmail?: string;
  salesRepPhone?: string;
  tradeAccountNumber?: string;
  category: VendorCategory;
  preferredMaterials: string[];
  deliveryNotes?: string;
  pricingNotes?: string;
  linkedWishlistItemIds: string[];
}

export type WishlistStatus = "Idea" | "Needed Soon" | "Ready to Buy" | "Purchased";
export type WishlistPriority = "Low" | "Medium" | "High";

export interface WishlistItem {
  id: string;
  name: string;
  vendorId?: string;
  category: VendorCategory;
  estimatedPrice?: number;
  priority: WishlistPriority;
  linkedJobId?: string;
  notes?: string;
  status: WishlistStatus;
}
