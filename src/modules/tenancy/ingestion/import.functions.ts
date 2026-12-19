// The single authorised import entry point. Admin-only, fail-closed.
// There is no public or anonymous import path.
//
// Two bounded surfaces share the same executor:
//   importSyntheticFixture — writes (canonical rows + ledger rows)
//   dryRunSyntheticFixture — writes nothing; returns per-record decisions
// The dry run is the only safe way to inspect an identity reconciliation
// before anyone authorises an execution turn.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  assertRelationshipColumns,
  sanitizeRecordPayload,
  TARGET_TABLE,
  validateRecordRelationships,
  type FixturePayload,
  type FixtureRecord,
  type FixtureRecordType,
} from "./contract";

const VALID_RECORD_TYPES = new Set<string>(Object.keys(TARGET_TABLE));

export function validateAndSanitizeFixtureInput(d: { payload: FixturePayload }): { payload: FixturePayload } {
  if (!d?.payload || typeof d.payload !== "object") throw new Error("payload is required");
  const p = d.payload;
  if (p.synthetic !== true) throw new Error("refused: payload is not marked synthetic");
  if (typeof p.fixture_id !== "string" || !p.fixture_id.trim()) throw new Error("payload.fixture_id is required");
  if (typeof p.source_name !== "string" || !p.source_name.trim()) throw new Error("payload.source_name is required");
  if (typeof p.source_seed !== "string" || !p.source_seed.trim()) throw new Error("payload.source_seed is required");
  if (typeof p.period_start !== "string" || typeof p.period_end !== "string") {
    throw new Error("payload.period_start and period_end are required");
  }
  if (!p.business || typeof p.business.slug !== "string" || typeof p.business.name !== "string") {
    throw new Error("payload.business.slug and name are required");
  }
  if (!Array.isArray(p.records)) throw new Error("payload.records must be an array");

  const cleanRecords: FixtureRecord[] = p.records.map((rec, idx) => {
    if (!rec || typeof rec !== "object") throw new Error(`records[${idx}] must be an object`);
    if (typeof rec.type !== "string" || !VALID_RECORD_TYPES.has(rec.type)) {
      throw new Error(`refused: unsupported record type "${String(rec.type)}" at records[${idx}]`);
    }
    if (typeof rec.source_id !== "string" || !rec.source_id.trim()) {
      throw new Error(`records[${idx}].source_id is required`);
    }
    const recordType = rec.type as FixtureRecordType;
    const targetTable = TARGET_TABLE[recordType];
    const rawPayload = rec.payload && typeof rec.payload === "object" ? rec.payload : {};
    const cleanPayload = targetTable ? sanitizeRecordPayload(targetTable, rawPayload) : {};

    validateRecordRelationships(recordType, rec.relationships);
    const cleanRel: Record<string, string> = {};
    if (rec.relationships && typeof rec.relationships === "object") {
      assertRelationshipColumns(targetTable, rec.relationships);
      for (const [k, v] of Object.entries(rec.relationships)) {
        if (typeof v === "string") cleanRel[k] = v;
      }
    }

    return {
      type: recordType,
      source_id: rec.source_id,
      ...(rec.occurred_at !== undefined ? { occurred_at: rec.occurred_at } : {}),
      ...(Object.keys(cleanRel).length > 0 ? { relationships: cleanRel } : {}),
      payload: cleanPayload,
    };
  });

  return {
    payload: {
      fixture_id: p.fixture_id,
      source_name: p.source_name,
      ...(typeof p.source_file === "string" ? { source_file: p.source_file } : {}),
      source_seed: p.source_seed,
      period_start: p.period_start,
      period_end: p.period_end,
      synthetic: true,
      business: {
        slug: p.business.slug,
        name: p.business.name,
        ...(typeof p.business.legal_name === "string" ? { legal_name: p.business.legal_name } : {}),
      },
      records: cleanRecords,
    },
  };
}

function refusal(fixtureId: string, dryRun: boolean) {
  return {
    ok: false,
    dry_run: dryRun,
    fixture_id: fixtureId,
    refused: "not-authorised: fixture import is admin-only.",
    inserted: 0, adopted: 0, skipped: 0,
    stale_mappings: [], reconcile_required: [], absences: [], decisions: [],
  };
}

export const importSyntheticFixture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateAndSanitizeFixtureInput)
  .handler(async ({ data, context }) => {
    // Authorisation is checked as the caller, before any privileged client.
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true) return refusal(data.payload.fixture_id, false);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { importFixture } = await import("./import.server");
    return importFixture(supabaseAdmin as never, data.payload, { authorised: true });
  });

/**
 * Read-only reconciliation report. Same validation, same ledger verification,
 * same natural-key resolution — zero writes. Safe to run against live data.
 */
export const dryRunSyntheticFixture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateAndSanitizeFixtureInput)
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true) return refusal(data.payload.fixture_id, true);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { importFixture } = await import("./import.server");
    return importFixture(supabaseAdmin as never, data.payload, { authorised: true, dryRun: true });
  });
