// Fixture import executor — server-only, admin-invoked, fail-closed.
//
// It writes exactly two kinds of thing:
//   1. canonical rows in the existing operational tables, and
//   2. ledger rows in migration_batches / migration_entity_map.
// It dispatches nothing: no email, SMS, webhook, payment or notification path
// is imported here, and fixture messages are inserted as historical rows.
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

/** The narrow slice of the Supabase client this harness uses. */
export interface IngestClient {
  from(table: string): any;
}

export interface ImportResult {
  ok: boolean;
  fixture_id: string;
  organisation_id?: string;
  batch_id?: string;
  refused?: string;
  manifest_mismatches?: { field: string; expected: string; actual: string }[];
  plan?: FixturePlan["counts"];
  inserted: number;
  skipped: number;
  reconcile_required: { source_id: string; reason: string }[];
  absences: { source_id: string; reason: string }[];
}

/** Roots that carry tenant ownership directly (see the tenancy migration). */
const TENANT_ROOT_TABLES = new Set(["customers", "properties", "leads"]);

export async function importFixture(
  client: IngestClient,
  payload: FixturePayload,
  opts: { authorised: boolean },
): Promise<ImportResult> {
  const empty = { inserted: 0, skipped: 0, reconcile_required: [], absences: [] };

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
  const organisationId = org.id as string;

  // 2. Batch — the durable import ledger head, one per fixture.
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
  const batchId = batch.id as string;

  // 3. Existing ledger for this fixture -> idempotency.
  const { data: priorRows } = await client
    .from("migration_entity_map")
    .select("old_record_id,new_table_name,new_record_id,payload_checksum")
    .eq("source_fixture_id", payload.fixture_id);

  const prior: ExistingLedgerRow[] = (priorRows ?? []).map((r: any) => ({
    source_id: r.old_record_id,
    target_table: r.new_table_name,
    checksum: r.payload_checksum,
  }));
  const canonicalBySourceId = new Map<string, string>(
    (priorRows ?? []).filter((r: any) => r.new_record_id).map((r: any) => [r.old_record_id, r.new_record_id as string]),
  );

  const plan = planFixtureImport(payload, prior);

  let inserted = 0;
  let skipped = plan.counts.skip_idempotent;
  const reconcile: { source_id: string; reason: string }[] = [];

  for (const op of plan.operations) {
    if (op.outcome === "skip_idempotent") continue;

    if (op.outcome === "reconcile_required") {
      reconcile.push({ source_id: op.source_id, reason: op.reason! });
      await recordLedger(client, batchId, organisationId, payload.fixture_id, op, null, "needs_review", op.reason!);
      continue;
    }
    if (op.outcome === "unsupported") {
      await recordLedger(client, batchId, organisationId, payload.fixture_id, op, null, "unsupported", op.reason!);
      continue;
    }

    const record = payload.records.find((r) => r.source_id === op.source_id)!;
    const row: Record<string, unknown> = { ...record.payload };
    if (TENANT_ROOT_TABLES.has(op.target_table!)) row["organisation_id"] = organisationId;

    // Relationships resolve from source IDs already mapped in this ledger.
    let unresolved: string | null = null;
    for (const [column, sourceRef] of Object.entries(op.relationships)) {
      const canonical = canonicalBySourceId.get(sourceRef);
      if (!canonical) { unresolved = `unresolved-relationship: ${column} -> ${sourceRef} is not mapped yet.`; break; }
      row[column] = canonical;
    }
    if (unresolved) {
      reconcile.push({ source_id: op.source_id, reason: unresolved });
      await recordLedger(client, batchId, organisationId, payload.fixture_id, op, null, "needs_review", unresolved);
      continue;
    }

    const { data: created, error: insErr } = await client.from(op.target_table!).insert(row).select("id").single();
    if (insErr) {
      reconcile.push({ source_id: op.source_id, reason: `insert-failed: ${insErr.message}` });
      await recordLedger(client, batchId, organisationId, payload.fixture_id, op, null, "failed", insErr.message);
      continue;
    }
    canonicalBySourceId.set(op.source_id, created.id as string);
    inserted++;
    await recordLedger(client, batchId, organisationId, payload.fixture_id, op, created.id as string, "migrated", null);
  }

  await client.from("migration_batches").update({
    status: reconcile.length ? "needs_review" : "completed",
    completed_at: new Date().toISOString(),
  }).eq("id", batchId);

  return {
    ok: reconcile.length === 0,
    fixture_id: payload.fixture_id,
    organisation_id: organisationId,
    batch_id: batchId,
    plan: plan.counts,
    inserted,
    skipped,
    reconcile_required: reconcile,
    absences: plan.absences,
  };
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
