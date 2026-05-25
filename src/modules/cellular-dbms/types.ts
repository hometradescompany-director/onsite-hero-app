// Cellular DBMS Core — scaffold types.
//
// Concept: every major business entity is a "cell". A cell owns its own
// data, links to other cells, has a status + history, carries notes, and
// exposes placeholder hooks for future rules + automation. These types are
// intentionally minimal — only ~30% of final depth — so future Lovable
// prompts can extend each cell without rewriting the architecture.

export type CellKind =
  | "CustomerCell"
  | "PropertyCell"
  | "JobCell"
  | "QuoteCell"
  | "InvoiceCell"
  | "VendorCell"
  | "MaterialCell"
  | "ServiceCell"
  | "StaffCell"
  | "WarrantyCell"
  | "CommunicationCell";

export type CellImplStatus = "Planned" | "Scaffolded" | "Active";

export interface CellLink {
  /** Target cell kind. */
  to: CellKind;
  /** Human-readable relationship label, e.g. "owns", "billed to". */
  relation: string;
}

export interface CellTimelineEvent {
  id: string;
  at: string; // ISO date
  label: string;
  detail?: string;
}

export interface CellNote {
  id: string;
  at: string;
  author?: string;
  body: string;
}

/** Placeholder for future rule/automation hooks attached to a cell. */
export interface CellBehaviour {
  id: string;
  trigger: string;   // e.g. "on:status-change", "on:created"
  action: string;    // e.g. "notify customer", "create invoice"
  enabled: boolean;
}

/** Common envelope every concrete *Cell extends. */
export interface CellBase {
  id: string;
  kind: CellKind;
  name: string;
  status: string;
  links: CellLink[];
  timeline: CellTimelineEvent[];
  notes: CellNote[];
  behaviours: CellBehaviour[];
}

/** Static metadata about a cell type — drives the System Map. */
export interface CellDescriptor {
  kind: CellKind;
  purpose: string;
  description: string;
  implStatus: CellImplStatus;
  linkedTo: CellKind[];
}
