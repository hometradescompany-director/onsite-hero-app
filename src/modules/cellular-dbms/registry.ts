// Cell registry — single source of truth for the System Map.
// Update implStatus here as cells move from Planned → Scaffolded → Active.
import type { CellDescriptor } from "./types";

export const CELL_REGISTRY: CellDescriptor[] = [
  {
    kind: "CustomerCell",
    purpose: "Person or business we sell to",
    description: "Owns properties, communications, and quotes. Root of most customer-facing flows.",
    implStatus: "Active",
    linkedTo: ["PropertyCell", "QuoteCell", "InvoiceCell", "CommunicationCell"],
  },
  {
    kind: "PropertyCell",
    purpose: "Physical site where work happens",
    description: "First-class cell. Customers can come and go (ownership change); the property persists. Jobs, quotes, invoices, documents and warranties attach here.",
    implStatus: "Active",
    linkedTo: ["CustomerCell", "JobCell", "QuoteCell", "InvoiceCell", "WarrantyCell"],
  },
  {
    kind: "JobCell",
    purpose: "A unit of work delivered on site",
    description: "Pulls services, consumes materials, scheduled to staff, produces invoices + warranty.",
    implStatus: "Active",
    linkedTo: ["PropertyCell", "QuoteCell", "MaterialCell", "VendorCell", "StaffCell", "WarrantyCell", "InvoiceCell"],
  },
  {
    kind: "QuoteCell",
    purpose: "Priced scope offered to a customer",
    description: "Built from service templates. Converts to a job when accepted.",
    implStatus: "Active",
    linkedTo: ["CustomerCell", "ServiceCell", "JobCell"],
  },
  {
    kind: "InvoiceCell",
    purpose: "Billable record for completed work",
    description: "Emitted from a job. Tracks payment status and ties back to the customer.",
    implStatus: "Scaffolded",
    linkedTo: ["JobCell", "CustomerCell"],
  },
  {
    kind: "VendorCell",
    purpose: "Supplier / trade-account partner",
    description: "Source of materials. Holds sales rep + account metadata. Feeds wishlist + procurement.",
    implStatus: "Scaffolded",
    linkedTo: ["MaterialCell", "JobCell"],
  },
  {
    kind: "MaterialCell",
    purpose: "Physical product consumed on jobs",
    description: "Linked to a preferred vendor and to the jobs that consume it.",
    implStatus: "Planned",
    linkedTo: ["VendorCell", "JobCell"],
  },
  {
    kind: "ServiceCell",
    purpose: "Reusable priced service template",
    description: "Library entry used by quotes. Carries SOP, pricing rules and upsells.",
    implStatus: "Active",
    linkedTo: ["QuoteCell"],
  },
  {
    kind: "StaffCell",
    purpose: "Internal team member",
    description: "Assigned to jobs. Holds pay band and role context.",
    implStatus: "Planned",
    linkedTo: ["JobCell"],
  },
  {
    kind: "WarrantyCell",
    purpose: "Post-job promise to the customer",
    description: "Generated from a completed job, attached to the property.",
    implStatus: "Planned",
    linkedTo: ["JobCell", "PropertyCell"],
  },
  {
    kind: "CommunicationCell",
    purpose: "Inbound / outbound message",
    description: "SMS, email, call notes. Threaded against a customer.",
    implStatus: "Scaffolded",
    linkedTo: ["CustomerCell"],
  },
];

/** High-level relationship edges drawn on the System Map. */
export const CELL_FLOWS: { label: string; chain: CellDescriptor["kind"][] }[] = [
  { label: "Sales → cash", chain: ["CustomerCell", "PropertyCell", "JobCell", "QuoteCell", "InvoiceCell"] },
  { label: "Job supply chain", chain: ["JobCell", "MaterialCell", "VendorCell"] },
  { label: "Post-delivery", chain: ["JobCell", "WarrantyCell"] },
  { label: "Customer comms", chain: ["CustomerCell", "CommunicationCell"] },
  { label: "Catalogue → quote", chain: ["ServiceCell", "QuoteCell"] },
  { label: "Team → delivery", chain: ["StaffCell", "JobCell"] },
];
