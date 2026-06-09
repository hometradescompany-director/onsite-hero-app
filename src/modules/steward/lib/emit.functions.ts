// Steward — emit(event) helper.
//
// Single entry point for writing to `system_events`. All pillars should
// call this rather than inserting directly. Uses the service role on the
// server so RLS-protected writes never depend on the caller's session
// having INSERT rights; the actor is taken from the authenticated user
// when present.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SystemEventInput } from "../types";

export const emitSystemEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: SystemEventInput) => {
    if (!input?.name) throw new Error("emit: event name is required");
    if (!input?.pillar) throw new Error("emit: pillar is required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { error, data: row } = await supabaseAdmin
      .from("system_events")
      .insert({
        name: data.name,
        pillar: data.pillar,
        actor_user_id: context.userId ?? null,
        cell_kind: data.cellKind ?? null,
        cell_id: data.cellId ?? null,
        payload: data.payload ?? {},
        occurred_at: data.occurredAt ?? new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) throw error;
    return { id: row.id };
  });
