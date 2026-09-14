// The single authorised import entry point. Admin-only, fail-closed.
// There is no public or anonymous import path.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { FixturePayload } from "./contract";

export const importSyntheticFixture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { payload: FixturePayload }) => {
    if (!d?.payload || typeof d.payload !== "object") throw new Error("payload is required");
    if (d.payload.synthetic !== true) throw new Error("refused: payload is not marked synthetic");
    if (!Array.isArray(d.payload.records)) throw new Error("payload.records must be an array");
    return d;
  })
  .handler(async ({ data, context }) => {
    // Authorisation is checked as the caller, before any privileged client.
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true) {
      return {
        ok: false,
        fixture_id: data.payload.fixture_id,
        refused: "not-authorised: fixture import is admin-only.",
        inserted: 0, skipped: 0, reconcile_required: [], absences: [],
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { importFixture } = await import("./import.server");
    return importFixture(supabaseAdmin as never, data.payload, { authorised: true });
  });
