// Atlas Cloud — BigQuery architecture proposal (declaration only).
//
// Nothing here creates a dataset. Atlas declares the shape it intends to use so
// the export pipeline, cost estimates and health checks share one definition.
// Operational data leaves the primary database ONLY through a named export.

export type BqType = "STRING" | "TIMESTAMP" | "INT64" | "FLOAT64" | "BOOL" | "JSON" | "DATE";

export interface BqField {
  name: string;
  type: BqType;
  mode: "REQUIRED" | "NULLABLE" | "REPEATED";
  /** Personal information classification — drives the anonymisation step. */
  pii: "none" | "pseudonymous" | "personal";
  description: string;
}

export interface BqTable {
  table: string;
  description: string;
  partitionField?: string;
  clusterFields?: string[];
  /** Days before rows expire. null = retained until explicitly deleted. */
  retentionDays: number | null;
  fields: BqField[];
}

export interface BqDataset {
  dataset: string;
  description: string;
  location: string;
  tables: BqTable[];
}

const LOCATION = "australia-southeast1";

const ts = (name: string, description: string): BqField => ({ name, type: "TIMESTAMP", mode: "REQUIRED", pii: "none", description });
const id = (name: string, description: string): BqField => ({ name, type: "STRING", mode: "REQUIRED", pii: "pseudonymous", description });

export const BIGQUERY_ARCHITECTURE: BqDataset[] = [
  {
    dataset: "atlas_events",
    description: "Exported slice of the Atlas event spine. Append-only, never the source of truth.",
    location: LOCATION,
    tables: [
      {
        table: "events",
        description: "system_events exported after redaction.",
        partitionField: "occurred_at",
        clusterFields: ["pillar", "name"],
        retentionDays: 730,
        fields: [
          id("event_id", "Source system_events id"),
          { name: "name", type: "STRING", mode: "REQUIRED", pii: "none", description: "Namespaced event name" },
          { name: "pillar", type: "STRING", mode: "REQUIRED", pii: "none", description: "Spine pillar" },
          { name: "cell_kind", type: "STRING", mode: "NULLABLE", pii: "none", description: "Registry kind" },
          { name: "cell_id", type: "STRING", mode: "NULLABLE", pii: "pseudonymous", description: "Entity id" },
          { name: "actor_hash", type: "STRING", mode: "NULLABLE", pii: "pseudonymous", description: "Salted hash of actor id — never the raw user id" },
          { name: "payload", type: "JSON", mode: "NULLABLE", pii: "pseudonymous", description: "Redacted payload" },
          ts("occurred_at", "Event time"),
        ],
      },
    ],
  },
  {
    dataset: "atlas_research",
    description: "Steward Research missions and their derived structures.",
    location: LOCATION,
    tables: [
      {
        table: "missions",
        description: "Research missions.",
        partitionField: "created_at",
        retentionDays: null,
        fields: [id("mission_id", "Mission id"), { name: "title", type: "STRING", mode: "REQUIRED", pii: "none", description: "Mission title" }, { name: "stage", type: "STRING", mode: "REQUIRED", pii: "none", description: "Run stage" }, ts("created_at", "Created")],
      },
      {
        table: "extracted_entities",
        description: "Entities extracted by a model, with provenance.",
        partitionField: "extracted_at",
        clusterFields: ["mission_id", "entity_type"],
        retentionDays: 730,
        fields: [
          id("entity_id", "Entity id"), id("mission_id", "Owning mission"),
          { name: "entity_type", type: "STRING", mode: "REQUIRED", pii: "none", description: "Entity class" },
          { name: "label", type: "STRING", mode: "REQUIRED", pii: "personal", description: "Surface form — may name a person" },
          { name: "confidence", type: "FLOAT64", mode: "REQUIRED", pii: "none", description: "0..1" },
          ts("extracted_at", "Extraction time"),
        ],
      },
      {
        table: "extracted_relationships",
        description: "Relationships between extracted entities.",
        partitionField: "extracted_at",
        clusterFields: ["mission_id"],
        retentionDays: 730,
        fields: [
          id("relationship_id", "Relationship id"), id("mission_id", "Owning mission"),
          id("from_entity_id", "Source entity"), id("to_entity_id", "Target entity"),
          { name: "predicate", type: "STRING", mode: "REQUIRED", pii: "none", description: "Relationship predicate" },
          { name: "confidence", type: "FLOAT64", mode: "REQUIRED", pii: "none", description: "0..1" },
          ts("extracted_at", "Extraction time"),
        ],
      },
    ],
  },
  {
    dataset: "atlas_observations",
    description: "Gateway and device observations approved for analysis.",
    location: LOCATION,
    tables: [
      {
        table: "observations",
        description: "Observations recorded through the Atlas Gateway.",
        partitionField: "observed_at",
        clusterFields: ["kind"],
        retentionDays: 365,
        fields: [
          id("observation_id", "Observation id"),
          { name: "kind", type: "STRING", mode: "REQUIRED", pii: "none", description: "Observation kind" },
          { name: "value", type: "JSON", mode: "NULLABLE", pii: "pseudonymous", description: "Redacted value" },
          ts("observed_at", "Observation time"),
        ],
      },
    ],
  },
  {
    dataset: "atlas_evidence",
    description: "Evidence items and their fingerprints. Content stays in Cloud Storage.",
    location: LOCATION,
    tables: [
      {
        table: "evidence_items",
        description: "Evidence metadata only — never the document body.",
        partitionField: "captured_at",
        clusterFields: ["mission_id"],
        retentionDays: null,
        fields: [
          id("evidence_id", "Evidence id"), id("mission_id", "Owning mission"),
          { name: "source_url", type: "STRING", mode: "NULLABLE", pii: "none", description: "Origin URL" },
          { name: "sha256", type: "STRING", mode: "REQUIRED", pii: "none", description: "Content fingerprint" },
          { name: "storage_uri", type: "STRING", mode: "NULLABLE", pii: "none", description: "gs:// pointer" },
          { name: "epistemic_class", type: "STRING", mode: "REQUIRED", pii: "none", description: "observed/reported/inferred/modelled/speculative" },
          ts("captured_at", "Capture time"),
        ],
      },
    ],
  },
  {
    dataset: "atlas_costs",
    description: "Model and infrastructure spend telemetry.",
    location: LOCATION,
    tables: [
      {
        table: "model_usage",
        description: "One row per model request. Mirrors the Atlas cloud.model.invoked event.",
        partitionField: "requested_at",
        clusterFields: ["provider", "model"],
        retentionDays: 730,
        fields: [
          id("request_id", "Request id"),
          { name: "provider", type: "STRING", mode: "REQUIRED", pii: "none", description: "Provider key" },
          { name: "model", type: "STRING", mode: "REQUIRED", pii: "none", description: "Model name" },
          { name: "purpose", type: "STRING", mode: "REQUIRED", pii: "none", description: "Declared purpose" },
          { name: "mission_id", type: "STRING", mode: "NULLABLE", pii: "pseudonymous", description: "Mission attribution" },
          { name: "input_tokens", type: "INT64", mode: "REQUIRED", pii: "none", description: "Estimated input tokens" },
          { name: "output_tokens", type: "INT64", mode: "REQUIRED", pii: "none", description: "Reported output tokens" },
          { name: "estimated_cost_aud", type: "FLOAT64", mode: "REQUIRED", pii: "none", description: "Pessimistic estimate" },
          { name: "latency_ms", type: "INT64", mode: "REQUIRED", pii: "none", description: "Round-trip latency" },
          { name: "success", type: "BOOL", mode: "REQUIRED", pii: "none", description: "Outcome" },
          ts("requested_at", "Request time"),
        ],
      },
      {
        table: "cloud_cost_estimates",
        description: "Daily rollup per service.",
        partitionField: "cost_date",
        retentionDays: 1095,
        fields: [
          { name: "cost_date", type: "DATE", mode: "REQUIRED", pii: "none", description: "Day" },
          { name: "service_key", type: "STRING", mode: "REQUIRED", pii: "none", description: "Atlas service key" },
          { name: "estimated_cost_aud", type: "FLOAT64", mode: "REQUIRED", pii: "none", description: "Estimated spend" },
        ],
      },
    ],
  },
  {
    dataset: "atlas_system_health",
    description: "Integration health checks over time.",
    location: LOCATION,
    tables: [
      {
        table: "integration_health_checks",
        description: "One row per executed health check.",
        partitionField: "checked_at",
        clusterFields: ["service_key"],
        retentionDays: 365,
        fields: [
          id("check_id", "Check id"),
          { name: "service_key", type: "STRING", mode: "REQUIRED", pii: "none", description: "Atlas service key" },
          { name: "ok", type: "BOOL", mode: "REQUIRED", pii: "none", description: "Outcome" },
          { name: "error_code", type: "STRING", mode: "NULLABLE", pii: "none", description: "Atlas CloudErrorCode" },
          { name: "latency_ms", type: "INT64", mode: "NULLABLE", pii: "none", description: "Latency" },
          ts("checked_at", "Check time"),
        ],
      },
    ],
  },
];

export function bqDataset(name: string): BqDataset | undefined {
  return BIGQUERY_ARCHITECTURE.find((d) => d.dataset === name);
}

/** Fields that must be hashed or dropped before export. */
export function personalFields(): { dataset: string; table: string; field: string }[] {
  const out: { dataset: string; table: string; field: string }[] = [];
  for (const d of BIGQUERY_ARCHITECTURE) {
    for (const t of d.tables) {
      for (const f of t.fields) {
        if (f.pii === "personal") out.push({ dataset: d.dataset, table: t.table, field: f.name });
      }
    }
  }
  return out;
}

/** The one query Atlas is allowed to run without a mission: a metadata probe. */
export const HEALTH_CHECK_SQL =
  "SELECT schema_name FROM `region-australia-southeast1`.INFORMATION_SCHEMA.SCHEMATA LIMIT 5";
