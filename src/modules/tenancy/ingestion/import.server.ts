// Fixture import executor — server-only, admin-invoked, fail-closed.
//
// It writes exactly two kinds of thing:
//   1. canonical rows in the existing operational tables, and
//   2. ledger rows in migration_batches / migration_entity_map.
// It dispatches nothing: no email, SMS, webhook, payment or notification path
// is imported here, and fixture messages are inserted as historical rows.
//
// IDENTITY INTEGRITY (2026-09-15 hardening)
//   • A prior ledger mapping counts as canonical only when `new_record_id` is
//     non-null AND that row still exists in `new_table_name`. Anything else is
//     a typed `stale_mapping` and is re-planned. Ledger history is preserved;
//     nothing is deleted.
//   • Before creating a customer, property or customer↔property edge, the
//     harness resolves source identity against existing org-scoped canonical
//     rows. A unique match is adopted (`adopted_existing`); several plausible
//     matches refuse as `ambiguous_match`. Never a silent second entity.
//   • `dryRun` performs every check and writes nothing at all.
//
// Column naming is the payload provider's contract: `record.payload` is passed
// through to the target table, with tenant ownership and resolved relationship
// foreign keys added by the harness. Anything the payload does not describe is
// left absent rather than invented.

import {
  planFixtureImport,
  validateAgainstManifest,
  checksumOf,
  type ExistingLedgerRow,
  type FixturePayload,
  type FixturePlan,
  type PlannedOperation,
} from "./contract";
import {
  resolveCustomer,
  resolveProperty,
  resolveCustomerProperty,
  type CustomerCandidate,
  type EdgeCandidate,
  type PropertyCandidate,
  type Resolution,
} from "./resolve";

/** The narrow slice of the Supabase client this harness uses. */
export interface IngestClient {
  from(table: string): any;
}

export type DecisionKind =
  | "insert"
  | "skip_idempotent"
  | "adopt_existing"
  | "stale_mapping"
  | "ambiguous_match"
  | "unresolved_relationship"
  | "reconcile_required"
  | "unsupported";

export interface RecordDecision {
  source_id: string;
  type: string;
  target_table: string | null;
  decision: DecisionKind;
  canonical_id: string | null;
  candidates?: string[];
  matched_on?: string;
  reason?: string;
}

/** A decision that cannot be treated as a safe outcome. */
export const UNSAFE_DECISIONS: DecisionKind[] = [
  "stale_mapping",
  "ambiguous_match",
  "unresolved_relationship",
  "reconcile_required",
];

export interface ImportResult {
  ok: boolean;
  dry_run: boolean;
  fixture_id: string;
  organisation_id?: string;
  batch_id?: string;
  refused?: string;
  manifest_mismatches?: { field: string; expected: string; actual: string }[];
  plan?: FixturePlan["counts"];
  inserted: number;
  adopted: number;
  skipped: number;
  stale_mappings: { source_id: string; target_table: string; reason: string }[];
  reconcile_required: { source_id: string; reason: string }[];
  absences: { source_id: string; reason: string }[];
  decisions: RecordDecision[];
}

/** Roots that carry tenant ownership directly (see the tenancy migration). */
const TENANT_ROOT_TABLES = new Set(["customers", "properties", "leads"]);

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

export function sanitizeRecordPayload(table: string, payload: Record<string, unknown>): Record<string, unknown> {
  const allowed = ALLOWED_PAYLOAD_COLUMNS[table];
  if (!allowed) return {};
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (allowed.has(key)) clean[key] = value;
  }
  return clean;
}

/** Ledger status used when an existing canonical row is adopted, not created. */
export const ADOPTED_STATUS = "adopted_existing";

export async function importFixture(
  client: IngestClient,
  payload: FixturePayload,
  opts: { authorised: boolean; dryRun?: boolean },
): Promise<ImportResult> {
  const dryRun = opts.dryRun === true;
  const empty = {
    dry_run: dryRun,
    inserted: 0,
    adopted: 0,
    skipped: 0,
    stale_mappings: [],
    reconcile_required: [],
    absences: [],
    decisions: [],
  };

  if (!opts.authorised) {
    return { ok: false, fixture_id: payload.fixture_id, refused: "not-authorised: fixture import requires an authorised admin path.", ...empty };
  }
  if (payload.synthetic !== true) {
    return { ok: false, fixture_id: payload.fixture_id, refused: "refused: only payloads explicitly marked synthetic may be imported.", ...empty };
  }

  const validation = validateAgainstManifest(payload);
  if (!validation.ok) {
    return {
      ok: false,
      fixture_id: payload.fixture_id,
      refused: "manifest-mismatch: payload does not match the registered manifest.",
      manifest_mismatches: validation.mismatches.map((m) => ({
        field: String(m.field),
        expected: String(m.expected),
        actual: String(m.actual),
      })),
      ...empty,
    };
  }
  const manifest = validation.manifest!;

  // 1. Organisation — synthetic, identified by fixture_id.
  //    A dry run only ever looks; it never creates the business account.
  let organisationId: string | null = null;
  if (dryRun) {
    const { data: existingOrg } = await client
      .from("organisations").select("id").eq("fixture_id", manifest.fixture_id).maybeSingle();
    organisationId = (existingOrg?.id as string) ?? null;
  } else {
    const { data: org, error: orgErr } = await client
      .from("organisations")
      .upsert(
        {
          slug: manifest.slug,
          name: manifest.business_name,
          legal_name: payload.business.legal_name ?? manifest.business_name,
          is_synthetic: true,
          fixture_id: manifest.fixture_id,
          source_seed: manifest.source_seed,
          period_start: manifest.period_start,
          period_end: manifest.period_end,
          timezone: manifest.timezone,
          currency: manifest.currency,
          gst_rate: manifest.gst_rate,
          notes: "Synthetic fixture business. Test data only — never a real customer of record.",
        },
        { onConflict: "fixture_id" },
      )
      .select("id")
      .single();
    if (orgErr) return { ok: false, fixture_id: payload.fixture_id, refused: `organisation upsert failed: ${orgErr.message}`, ...empty };
    organisationId = org.id as string;
  }

  // 2. Batch — the durable import ledger head, one per fixture.
  let batchId: string | null = null;
  if (!dryRun) {
    const { data: batch, error: batchErr } = await client
      .from("migration_batches")
      .upsert(
        {
          name: `fixture:${payload.fixture_id}`,
          status: "running",
          organisation_id: organisationId,
          fixture_id: payload.fixture_id,
          source_name: payload.source_name,
          source_seed: payload.source_seed,
          source_period_start: payload.period_start,
          source_period_end: payload.period_end,
          is_synthetic: true,
          manifest: manifest as unknown as Record<string, unknown>,
          payload_checksum: checksumOf(payload.records.map((r) => r.source_id).sort()),
        },
        { onConflict: "fixture_id" },
      )
      .select("id")
      .single();
    if (batchErr) return { ok: false, fixture_id: payload.fixture_id, refused: `batch upsert failed: ${batchErr.message}`, ...empty };
    batchId = batch.id as string;
  }

  // 3. Existing ledger for this fixture -> idempotency, verified against reality.
  const { data: priorRows } = await client
    .from("migration_entity_map")
    .select("old_record_id,new_table_name,new_record_id,payload_checksum")
    .eq("source_fixture_id", payload.fixture_id);

  const verified = await verifyLedger(client, priorRows ?? []);

  const prior: ExistingLedgerRow[] = verified.valid.map((r) => ({
    source_id: r.old_record_id,
    target_table: r.new_table_name,
    checksum: r.payload_checksum,
  }));
  const canonicalBySourceId = new Map<string, string>(
    verified.valid.map((r) => [r.old_record_id, r.new_record_id as string]),
  );

  const plan = planFixtureImport(payload, prior);

  const index = await loadResolverIndex(client, organisationId);

  let inserted = 0;
  let adopted = 0;
  let skipped = plan.counts.skip_idempotent;
  const reconcile: { source_id: string; reason: string }[] = [];
  const decisions: RecordDecision[] = [];

  const staleBySourceId = new Map(verified.stale.map((s) => [s.source_id, s]));

  for (const op of plan.operations) {
    const base = { source_id: op.source_id, type: op.type, target_table: op.target_table };

    if (op.outcome === "skip_idempotent") {
      decisions.push({ ...base, decision: "skip_idempotent", canonical_id: canonicalBySourceId.get(op.source_id) ?? null });
      continue;
    }

    if (op.outcome === "reconcile_required") {
      reconcile.push({ source_id: op.source_id, reason: op.reason! });
      decisions.push({ ...base, decision: "reconcile_required", canonical_id: null, reason: op.reason });
      if (!dryRun) await recordLedger(client, batchId!, organisationId!, payload.fixture_id, op, null, "needs_review", op.reason!);
      continue;
    }
    if (op.outcome === "unsupported") {
      decisions.push({ ...base, decision: "unsupported", canonical_id: null, reason: op.reason });
      if (!dryRun) await recordLedger(client, batchId!, organisationId!, payload.fixture_id, op, null, "unsupported", op.reason!);
      continue;
    }

    // A source id whose prior mapping is stale is re-planned, and reported as
    // such — it must never read as a clean first insert.
    const stale = staleBySourceId.get(op.source_id);

    const record = payload.records.find((r) => r.source_id === op.source_id)!;
    const row: Record<string, unknown> = sanitizeRecordPayload(op.target_table!, record.payload);
    if (TENANT_ROOT_TABLES.has(op.target_table!)) row["organisation_id"] = organisationId;

    // Relationships resolve from source IDs already mapped (or adopted).
    let unresolved: string | null = null;
    const resolvedRefs: Record<string, string> = {};
    for (const [column, sourceRef] of Object.entries(op.relationships)) {
      const canonical = canonicalBySourceId.get(sourceRef);
      if (!canonical) { unresolved = `unresolved-relationship: ${column} -> ${sourceRef} is not mapped yet.`; break; }
      row[column] = canonical;
      resolvedRefs[column] = canonical;
    }
    if (unresolved) {
      reconcile.push({ source_id: op.source_id, reason: unresolved });
      decisions.push({ ...base, decision: "unresolved_relationship", canonical_id: null, reason: unresolved });
      if (!dryRun) await recordLedger(client, batchId!, organisationId!, payload.fixture_id, op, null, "needs_review", unresolved);
      continue;
    }

    // Resolve-before-create.
    const resolution = resolveExisting(op, record.payload, resolvedRefs, index);

    if (resolution.kind === "ambiguous") {
      const reason = resolution.reason!;
      reconcile.push({ source_id: op.source_id, reason });
      decisions.push({ ...base, decision: "ambiguous_match", canonical_id: null, candidates: resolution.candidates, matched_on: resolution.matched_on, reason });
      if (!dryRun) await recordLedger(client, batchId!, organisationId!, payload.fixture_id, op, null, "needs_review", reason);
      continue;
    }

    if (resolution.kind === "adopt") {
      const canonicalId = resolution.canonical_id!;
      const reason = `${ADOPTED_STATUS}: source ${op.source_id} resolved to existing canonical ${op.target_table}.${canonicalId} on ${resolution.matched_on}${stale ? `; prior mapping was ${stale.reason}` : ""}.`;
      canonicalBySourceId.set(op.source_id, canonicalId);
      adopted++;
      decisions.push({ ...base, decision: "adopt_existing", canonical_id: canonicalId, matched_on: resolution.matched_on, reason });
      if (!dryRun) await recordLedger(client, batchId!, organisationId!, payload.fixture_id, op, canonicalId, ADOPTED_STATUS, reason);
      continue;
    }

    if (stale) {
      // Nothing existing to adopt, and the prior mapping does not hold. This is
      // reported rather than silently re-created, so provenance stays honest.
      reconcile.push({ source_id: op.source_id, reason: stale.reason });
      decisions.push({ ...base, decision: "stale_mapping", canonical_id: null, reason: stale.reason });
      if (!dryRun) await recordLedger(client, batchId!, organisationId!, payload.fixture_id, op, null, "needs_review", stale.reason);
      continue;
    }

    if (dryRun) {
      decisions.push({ ...base, decision: "insert", canonical_id: null, reason: "dry-run: would create a new canonical row." });
      // Placeholder so dependents in the same dry run resolve as "would link"
      // instead of reading as unresolved. Never written anywhere.
      canonicalBySourceId.set(op.source_id, `dry-run:${op.source_id}`);
      inserted++;
      continue;
    }

    const { data: created, error: insErr } = await client.from(op.target_table!).insert(row).select("id").single();
    if (insErr) {
      reconcile.push({ source_id: op.source_id, reason: `insert-failed: ${insErr.message}` });
      decisions.push({ ...base, decision: "reconcile_required", canonical_id: null, reason: `insert-failed: ${insErr.message}` });
      await recordLedger(client, batchId!, organisationId!, payload.fixture_id, op, null, "failed", insErr.message);
      continue;
    }
    canonicalBySourceId.set(op.source_id, created.id as string);
    inserted++;
    decisions.push({ ...base, decision: "insert", canonical_id: created.id as string });
    await recordLedger(client, batchId!, organisationId!, payload.fixture_id, op, created.id as string, "migrated", null);
  }

  if (!dryRun) {
    await client.from("migration_batches").update({
      status: reconcile.length ? "needs_review" : "completed",
      completed_at: new Date().toISOString(),
    }).eq("id", batchId);
  }

  const unsafe = decisions.some((d) => UNSAFE_DECISIONS.includes(d.decision));

  return {
    ok: !unsafe && reconcile.length === 0 && verified.stale.length === 0,
    dry_run: dryRun,
    fixture_id: payload.fixture_id,
    organisation_id: organisationId ?? undefined,
    batch_id: batchId ?? undefined,
    plan: plan.counts,
    inserted,
    adopted,
    skipped,
    stale_mappings: verified.stale,
    reconcile_required: reconcile,
    absences: plan.absences,
    decisions,
  };
}

// ---------------------------------------------------------------- ledger

export interface LedgerVerification {
  valid: { old_record_id: string; new_table_name: string; new_record_id: string; payload_checksum: string | null }[];
  stale: { source_id: string; target_table: string; reason: string }[];
}

/**
 * A mapping is canonical only if it names a row that still exists. Null
 * targets (`needs_review`, `failed`, `unsupported`) and dangling targets are
 * typed stale — never idempotent success. Nothing is deleted here.
 */
export async function verifyLedger(client: IngestClient, rows: any[]): Promise<LedgerVerification> {
  const valid: LedgerVerification["valid"] = [];
  const stale: LedgerVerification["stale"] = [];
  const byTable = new Map<string, any[]>();

  for (const r of rows) {
    const table = r.new_table_name as string;
    if (!r.new_record_id) {
      if (r.migration_status === "unsupported" || table === "unsupported") continue; // typed absence, already honest
      stale.push({
        source_id: r.old_record_id,
        target_table: table,
        reason: `stale_mapping: ledger row for ${r.old_record_id} has no canonical target in ${table}; it cannot count as an imported record.`,
      });
      continue;
    }
    byTable.set(table, [...(byTable.get(table) ?? []), r]);
  }

  for (const [table, tableRows] of byTable) {
    const ids = tableRows.map((r) => r.new_record_id as string);
    const { data: found, error } = await client.from(table).select("id").in("id", ids);
    if (error) {
      for (const r of tableRows) {
        stale.push({
          source_id: r.old_record_id,
          target_table: table,
          reason: `stale_mapping: could not verify ${table}.${r.new_record_id} exists (${error.message}); refusing to treat it as imported.`,
        });
      }
      continue;
    }
    const alive = new Set((found ?? []).map((f: any) => f.id as string));
    for (const r of tableRows) {
      if (alive.has(r.new_record_id as string)) {
        valid.push({
          old_record_id: r.old_record_id,
          new_table_name: table,
          new_record_id: r.new_record_id,
          payload_checksum: r.payload_checksum ?? null,
        });
      } else {
        stale.push({
          source_id: r.old_record_id,
          target_table: table,
          reason: `stale_mapping: ledger points at ${table}.${r.new_record_id}, which no longer exists.`,
        });
      }
    }
  }

  return { valid, stale };
}

// ------------------------------------------------------------- resolution

interface ResolverIndex {
  organisationId: string | null;
  customers: CustomerCandidate[];
  properties: PropertyCandidate[];
  edges: EdgeCandidate[];
}

async function loadResolverIndex(client: IngestClient, organisationId: string | null): Promise<ResolverIndex> {
  if (!organisationId) return { organisationId: null, customers: [], properties: [], edges: [] };

  // Every candidate set is filtered by organisation at the query, so the
  // resolver itself can never cross a tenant boundary.
  const { data: customers } = await client
    .from("customers").select("id,name,email,phone,address").eq("organisation_id", organisationId);
  const { data: properties } = await client
    .from("properties").select("id,address_hash").eq("organisation_id", organisationId);

  const customerIds = (customers ?? []).map((c: any) => c.id as string);
  let edges: EdgeCandidate[] = [];
  if (customerIds.length) {
    const { data } = await client
      .from("customer_properties").select("id,customer_id,property_id").in("customer_id", customerIds);
    edges = (data ?? []) as EdgeCandidate[];
  }

  return {
    organisationId,
    customers: (customers ?? []) as CustomerCandidate[],
    properties: (properties ?? []) as PropertyCandidate[],
    edges,
  };
}

function resolveExisting(
  op: PlannedOperation,
  payload: Record<string, unknown>,
  resolvedRefs: Record<string, string>,
  index: ResolverIndex,
): Resolution {
  if (!index.organisationId) return { kind: "none" };
  switch (op.type) {
    case "customer":
      return resolveCustomer(payload, index.customers);
    case "property":
      return resolveProperty(payload, index.properties);
    case "customer_property":
      return resolveCustomerProperty(
        resolvedRefs["customer_id"] ?? null,
        resolvedRefs["property_id"] ?? null,
        index.edges,
      );
    default:
      return { kind: "none" };
  }
}

async function recordLedger(
  client: IngestClient,
  batchId: string,
  organisationId: string,
  fixtureId: string,
  op: PlannedOperation,
  canonicalId: string | null,
  status: string,
  reason: string | null,
) {
  await client.from("migration_entity_map").upsert(
    {
      migration_batch_id: batchId,
      organisation_id: organisationId,
      source_fixture_id: fixtureId,
      old_table_name: `fixture.${op.type}`,
      old_record_id: op.source_id,
      new_table_name: op.target_table ?? "unsupported",
      new_record_id: canonicalId,
      migration_status: status,
      payload_checksum: op.checksum,
      source_occurred_at: op.occurred_at,
      absence_reason: reason,
    },
    { onConflict: "old_table_name,old_record_id,new_table_name" },
  );
}
