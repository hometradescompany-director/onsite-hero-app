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
import type { FixturePayload } from "./contract";

function validatePayload(d: { payload: FixturePayload }) {
  if (!d?.payload || typeof d.payload !== "object") throw new Error("payload is required");
  if (d.payload.synthetic !== true) throw new Error("refused: payload is not marked synthetic");
  if (!Array.isArray(d.payload.records)) throw new Error("payload.records must be an array");
  return d;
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
  .inputValidator(validatePayload)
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
  .inputValidator(validatePayload)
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
