// Fixture ingestion contract — the shape the harness accepts, and the pure
// planning logic that turns a payload into ledger operations.
//
// The durable ledger is the EXISTING migration machinery:
//   migration_batches      — one row per fixture (unique on fixture_id)
//   migration_entity_map   — one row per source record -> canonical record
// No parallel importer registry is introduced.

import { findManifest, type FixtureCounts, type FixtureManifest } from "../fixtures";

export type FixtureRecordType =
  | "customer" | "property" | "customer_property" | "lead" | "quote" | "job"
  | "invoice" | "payment" | "message" | "photo_evidence" | "time_entry";

export interface FixtureRecord {
  type: FixtureRecordType;
  /** Stable source ID, e.g. "TBP-CUST-0007". Idempotency key. */
  source_id: string;
  /** Original effective/occurrence time from the fixture period. */
  occurred_at?: string | null;
  /** Relationships expressed by *source* IDs, never by canonical UUIDs. */
  relationships?: Record<string, string>;
  payload: Record<string, unknown>;
}

export interface FixturePayload {
  fixture_id: string;
  source_name: string;
  source_file?: string;
  source_seed: string;
  period_start: string;
  period_end: string;
  /** Must be true. The harness fails closed on anything else. */
  synthetic: true;
  business: { slug: string; name: string; legal_name?: string };
  records: FixtureRecord[];
}

/** Where each fixture record type lands, or why it cannot land honestly. */
export const TARGET_TABLE: Record<FixtureRecordType, string | null> = {
  customer: "customers",
  property: "properties",
  // The ownership edge between a customer and a property. Carried as its own
  // record so the relationship is stated once, by source ID, rather than
  // duplicated as copied address fields on every downstream record.
  customer_property: "customer_properties",
  lead: "leads",
  quote: "quotes",
  job: "jobs",
  invoice: "invoices",
  payment: "invoice_payments",
  message: "communications",
  photo_evidence: "entity_attachments",
  // No honest representation: `labour_tasks` is a catalogue of task
  // definitions, not a per-job time ledger. Recorded as a typed absence
  // rather than inventing a subsystem to hit a count.
  time_entry: null,
};

/** Explicit per-table column allowlist for synthetic fixture payload writes. */
export const ALLOWED_PAYLOAD_COLUMNS: Record<string, ReadonlySet<string>> = {
  customers: new Set(["name", "email", "phone", "address", "notes"]),
  properties: new Set([
    "address_line1", "address_line2", "suburb", "state", "postcode", "country",
    "property_type", "construction_year", "storeys", "roof_type", "wall_type",
    "ownership_status", "notes",
  ]),
  customer_properties: new Set(["role", "is_primary", "valid_from", "valid_to", "notes"]),
  leads: new Set(["title", "category", "source", "stage", "value_estimate", "notes"]),
  quotes: new Set(["number", "title", "category", "status", "subtotal", "tax", "total", "gst_rate", "notes"]),
  jobs: new Set(["title", "description", "category", "status", "address", "scheduled_at"]),
  invoices: new Set(["number", "status", "subtotal", "tax", "total", "balance_due", "due_date"]),
  invoice_payments: new Set(["amount", "method", "reference", "is_deposit", "paid_at"]),
  communications: new Set(["channel", "direction", "body", "source", "external_id", "dedup_hash", "occurred_at", "attachments"]),
  entity_attachments: new Set(["entity_kind", "category", "file_name", "file_type", "file_url", "caption"]),
};

/** The only relationship columns a fixture record may set, per target table. */
export const ALLOWED_RELATIONSHIP_COLUMNS: Record<string, ReadonlySet<string>> = {
  customer_properties: new Set(["customer_id", "property_id"]),
  leads: new Set(["customer_id", "property_id"]),
  quotes: new Set(["customer_id", "property_id"]),
  jobs: new Set(["customer_id", "property_id", "quote_id"]),
  invoices: new Set(["customer_id", "property_id", "quote_id"]),
  invoice_payments: new Set(["invoice_id"]),
  communications: new Set(["customer_id", "job_id"]),
  entity_attachments: new Set(["entity_id"]),
};

/** Refuses, rather than drops, a relationship key outside the allowlist. */
export function assertRelationshipColumns(table: string | null, relationships: Record<string, unknown>): void {
  const allowed = table ? ALLOWED_RELATIONSHIP_COLUMNS[table] : undefined;
  for (const key of Object.keys(relationships)) {
    if (!allowed?.has(key)) {
      throw new Error(`refused: relationship "${key}" is not allowed for ${table ?? "this record type"}`);
    }
  }
}

export function validateRecordRelationships(type: FixtureRecordType, relationships: unknown): void {
  const allowed = Object.hasOwn(TARGET_TABLE, type)
    ? (ALLOWED_RELATIONSHIP_COLUMNS[TARGET_TABLE[type] ?? ""] ?? new Set<string>()) : undefined;
  if (!allowed) throw new Error(`refused: unsupported record type "${String(type)}"`);
  if (relationships === undefined) return;
  if (!relationships || typeof relationships !== "object" || Array.isArray(relationships)) {
    throw new Error(`refused: invalid relationships for ${type}`);
  }
  for (const [column, sourceId] of Object.entries(relationships)) {
    if (!allowed.has(column)) throw new Error(`refused: relationship "${column}" is not allowed for ${type}`);
    if (typeof sourceId !== "string" || !sourceId.trim()) {
      throw new Error(`refused: invalid source ID for ${type}.${column}`);
    }
  }
}

export function sanitizeRecordPayload(table: string, payload: Record<string, unknown>): Record<string, unknown> {
  const allowed = ALLOWED_PAYLOAD_COLUMNS[table];
  if (!allowed) return {};
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (allowed.has(key)) clean[key] = value;
  }
  return clean;
}

export const UNSUPPORTED_REASON: Partial<Record<FixtureRecordType, string>> = {
  time_entry:
    "unsupported-in-current-schema: no per-job time-entry ledger exists; labour_tasks is a task-definition catalogue, not time worked.",
};

/** Photo evidence with no bytes stays metadata plus a typed absence. */
export const EVIDENCE_BYTES_ABSENCE =
  "no-storage-object: fixture describes evidence metadata only; no image bytes exist and none were invented.";

export type PlanOutcome = "insert" | "skip_idempotent" | "reconcile_required" | "unsupported";

export interface PlannedOperation {
  source_id: string;
  type: FixtureRecordType;
  target_table: string | null;
  outcome: PlanOutcome;
  checksum: string;
  occurred_at: string | null;
  reason?: string;
  /** Relationships stay as source IDs; resolution happens at execution. */
  relationships: Record<string, string>;
}

export interface ExistingLedgerRow {
  source_id: string;
  target_table: string | null;
  checksum: string | null;
}

export interface FixturePlan {
  fixture_id: string;
  operations: PlannedOperation[];
  counts: Record<PlanOutcome, number>;
  absences: { source_id: string; reason: string }[];
}

/** Deterministic, non-cryptographic content hash (FNV-1a, 64-bit, hex). */
export function checksumOf(value: unknown): string {
  const json = stableStringify(value);
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  for (let i = 0; i < json.length; i++) {
    hash ^= BigInt(json.charCodeAt(i));
    hash = (hash * prime) & 0xffffffffffffffffn;
  }
  return hash.toString(16).padStart(16, "0");
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
}

export function manifestCountsOf(payload: FixturePayload): FixtureCounts {
  const n = (t: FixtureRecordType) => payload.records.filter((r) => r.type === t).length;
  return {
    customers: n("customer"), leads: n("lead"), jobs: n("job"), quotes: n("quote"),
    invoices: n("invoice"), payments: n("payment"), photo_evidence: n("photo_evidence"),
    messages: n("message"), time_entries: n("time_entry"),
  };
}

export interface ManifestValidation {
  ok: boolean;
  manifest?: FixtureManifest;
  mismatches: { field: keyof FixtureCounts | "fixture_id" | "source_seed" | "period"; expected: unknown; actual: unknown }[];
}

export function validateAgainstManifest(payload: FixturePayload): ManifestValidation {
  const manifest = findManifest(payload.fixture_id);
  if (!manifest) {
    return { ok: false, mismatches: [{ field: "fixture_id", expected: "a registered manifest", actual: payload.fixture_id }] };
  }
  const mismatches: ManifestValidation["mismatches"] = [];
  if (payload.source_seed !== manifest.source_seed) {
    mismatches.push({ field: "source_seed", expected: manifest.source_seed, actual: payload.source_seed });
  }
  if (payload.period_start !== manifest.period_start || payload.period_end !== manifest.period_end) {
    mismatches.push({
      field: "period",
      expected: `${manifest.period_start}..${manifest.period_end}`,
      actual: `${payload.period_start}..${payload.period_end}`,
    });
  }
  const actual = manifestCountsOf(payload);
  (Object.keys(manifest.counts) as (keyof FixtureCounts)[]).forEach((k) => {
    if (actual[k] !== manifest.counts[k]) mismatches.push({ field: k, expected: manifest.counts[k], actual: actual[k] });
  });
  return { ok: mismatches.length === 0, manifest, mismatches };
}

/**
 * Pure plan builder. Rerunning the same payload against the ledger produces
 * only `skip_idempotent`; a changed payload produces `reconcile_required`
 * (refusal with a recorded reason) — never a silent second entity.
 */
export function planFixtureImport(payload: FixturePayload, existing: ExistingLedgerRow[]): FixturePlan {
  const byId = new Map(existing.map((e) => [e.source_id, e]));
  const counts: Record<PlanOutcome, number> = {
    insert: 0, skip_idempotent: 0, reconcile_required: 0, unsupported: 0,
  };
  const absences: FixturePlan["absences"] = [];

  const operations = payload.records.map<PlannedOperation>((record) => {
    const target = TARGET_TABLE[record.type];
    const checksum = checksumOf({ p: record.payload, r: record.relationships ?? {}, o: record.occurred_at ?? null });
    const base = {
      source_id: record.source_id,
      type: record.type,
      target_table: target,
      checksum,
      occurred_at: record.occurred_at ?? null,
      relationships: record.relationships ?? {},
    };

    if (target === null) {
      const reason = UNSUPPORTED_REASON[record.type] ?? "unsupported-in-current-schema";
      absences.push({ source_id: record.source_id, reason });
      counts.unsupported++;
      return { ...base, outcome: "unsupported", reason };
    }

    if (record.type === "photo_evidence" && !record.payload["storage_path"]) {
      absences.push({ source_id: record.source_id, reason: EVIDENCE_BYTES_ABSENCE });
    }

    const prior = byId.get(record.source_id);
    if (!prior) {
      counts.insert++;
      return { ...base, outcome: "insert" };
    }
    if (prior.checksum === checksum) {
      counts.skip_idempotent++;
      return { ...base, outcome: "skip_idempotent" };
    }
    counts.reconcile_required++;
    return {
      ...base,
      outcome: "reconcile_required",
      reason: `payload-changed: source ${record.source_id} already mapped with checksum ${prior.checksum}; refusing to create a second entity.`,
    };
  });

  return { fixture_id: payload.fixture_id, operations, counts, absences };
}

/**
 * Import is a historical record load. Nothing in the contract may dispatch.
 * Kept as an explicit, testable statement of the boundary.
 */
export const IMPORT_NEVER_DISPATCHES = [
  "email", "sms", "whatsapp", "webhook", "payment capture", "customer notification",
] as const;
