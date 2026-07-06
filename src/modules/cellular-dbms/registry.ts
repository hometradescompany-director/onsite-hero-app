// Cell registry — derived from the Universal Registry manifest.
// Kept as a thin adapter so the legacy System Map still renders.
// Source of truth: src/modules/registry/manifest.ts
import type { CellDescriptor, CellKind, CellImplStatus } from "./types";
import { REGISTRY_MANIFEST } from "@/modules/registry/manifest";
import type { RegistryDefinition } from "@/modules/registry/types";

const KIND_TO_CELL: Record<string, CellKind> = {
  customer: "CustomerCell",
  property: "PropertyCell",
  job: "JobCell",
  quote: "QuoteCell",
  invoice: "InvoiceCell",
  supplier: "VendorCell",
  material: "MaterialCell",
  communication: "CommunicationCell",
};

const STATUS_TO_IMPL: Record<RegistryDefinition["status"], CellImplStatus> = {
  live: "Active",
  partial: "Scaffolded",
  contract: "Planned",
  planned: "Planned",
};

function linkKinds(r: RegistryDefinition): CellKind[] {
  const out = new Set<CellKind>();
  for (const rel of r.duties.relationships) {
    const [, target] = rel.split(":");
    const cell = target ? KIND_TO_CELL[target] : undefined;
    if (cell) out.add(cell);
  }
  return Array.from(out);
}

// Static supplemental entries for cells that don't yet have a full manifest match.
const EXTRA_CELLS: CellDescriptor[] = [
  { kind: "ServiceCell", purpose: "Reusable priced service template",
    description: "Library entry used by quotes. Carries SOP, pricing rules and upsells.",
    implStatus: "Active", linkedTo: ["QuoteCell"] },
  { kind: "StaffCell", purpose: "Internal team member",
    description: "Assigned to jobs. Holds pay band and role context.",
    implStatus: "Planned", linkedTo: ["JobCell"] },
  { kind: "WarrantyCell", purpose: "Post-job promise to the customer",
    description: "Generated from a completed job, attached to the property.",
    implStatus: "Planned", linkedTo: ["JobCell", "PropertyCell"] },
];

export const CELL_REGISTRY: CellDescriptor[] = [
  ...REGISTRY_MANIFEST
    .filter((r) => KIND_TO_CELL[r.kind])
    .map<CellDescriptor>((r) => ({
      kind: KIND_TO_CELL[r.kind],
      purpose: r.name,
      description: r.description,
      implStatus: STATUS_TO_IMPL[r.status],
      linkedTo: linkKinds(r),
    })),
  ...EXTRA_CELLS,
];

export const CELL_FLOWS: { label: string; chain: CellKind[] }[] = [
  { label: "Sales → cash", chain: ["CustomerCell", "PropertyCell", "JobCell", "QuoteCell", "InvoiceCell"] },
  { label: "Job supply chain", chain: ["JobCell", "MaterialCell", "VendorCell"] },
  { label: "Post-delivery", chain: ["JobCell", "WarrantyCell"] },
  { label: "Customer comms", chain: ["CustomerCell", "CommunicationCell"] },
  { label: "Catalogue → quote", chain: ["ServiceCell", "QuoteCell"] },
  { label: "Team → delivery", chain: ["StaffCell", "JobCell"] },
];
