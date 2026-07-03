// Cost Review — shared types.
export type CostEntityKind =
  | "material"
  | "labour_task"
  | "equipment"
  | "assembly"
  | "supplier_line";

export interface CostChangeRow {
  entity_kind: CostEntityKind | string;
  entity_id: string;
  entity_name: string | null;
  cost_type: string;
  previous_amount: number | null;
  current_amount: number;
  currency: string;
  unit: string | null;
  pct_change: number | null;
  effective_from: string;
  source: string | null;
  source_ref: string | null;
  supplier_id: string | null;
  supplier_name: string | null;
  changed_by: string | null;
  history_id: string;
}

export type WarningKind =
  | "missing_cost"
  | "stale_cost"
  | "supplier_price_changed"
  | "labour_rate_changed"
  | "equipment_rate_changed"
  | "accepted_below_margin";

export interface CostWarning {
  kind: WarningKind;
  entity_kind: string;
  entity_id: string;
  entity_name: string | null;
  message: string;
  severity: "info" | "warning" | "critical";
  detected_at: string;
  metadata?: { [k: string]: string | number | boolean | null };
}

export interface ImpactSummary {
  entity_kind: string;
  entity_id: string;
  assemblies: Array<{ id: string; name: string }>;
  quote_modules: Array<{ id: string; name: string }>;
  draft_quotes: Array<{ id: string; number: string; title: string; total: number }>;
  accepted_quotes: Array<{ id: string; number: string; title: string; total: number; accepted_at: string | null }>;
  jobs: Array<{ id: string; title: string; status: string }>;
  suppliers: Array<{ id: string; name: string }>;
}

export interface DashboardPayload {
  biggest_increases: CostChangeRow[];
  biggest_decreases: CostChangeRow[];
  most_affected_assemblies: Array<{ id: string; name: string; change_count: number }>;
  draft_quotes_needing_review: Array<{ id: string; number: string; title: string; stale_lines: number }>;
  missing_cost_count: number;
  supplier_volatility: Array<{ supplier_id: string; supplier_name: string; change_count: number }>;
}

export interface DraftQuoteReviewItem {
  quote_id: string;
  number: string;
  title: string;
  status: string;
  total: number;
  stale_lines: number;
  potential_new_total: number;
  delta: number;
}
