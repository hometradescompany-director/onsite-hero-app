// Universal relationship engine — the spine of the HTC Hub knowledge graph.
//
// Every module links records here rather than by adding new join tables.
// `kind` is the cell/entity name (customer, property, material, assembly,
// quote, quote_module, asset, job, supplier, ...). `id` is that record's uuid.
export type EntityKind = string;

export interface EntityRef {
  kind: EntityKind;
  id: string;
}

export interface EntityRelationshipRow {
  id: string;
  from_kind: EntityKind;
  from_id: string;
  to_kind: EntityKind;
  to_id: string;
  relation: string;
  strength: number | null;
  metadata: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EntityAttributeRow {
  id: string;
  entity_kind: EntityKind;
  entity_id: string;
  key: string;
  value: unknown;
  unit: string | null;
  data_type: string;
  source: string | null;
  confidence: number | null;
  effective_from: string | null;
  effective_to: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CostHistoryRow {
  id: string;
  entity_kind: EntityKind;
  entity_id: string;
  cost_type: string;
  amount: number;
  currency: string;
  unit: string | null;
  supplier_id: string | null;
  source: string | null;
  source_ref: string | null;
  effective_from: string;
  effective_to: string | null;
  reason: string | null;
  changed_by: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface KnowledgeGraphEdge {
  id: string;
  from_kind: EntityKind;
  from_id: string;
  to_kind: EntityKind;
  to_id: string;
  relation: string;
  metadata: Record<string, unknown>;
  created_at: string;
}
