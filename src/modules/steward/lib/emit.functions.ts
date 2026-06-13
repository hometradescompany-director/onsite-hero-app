// Steward — emit(event) helpers.
//
// Single entry point for writing to `system_events`. All pillars should call
// these rather than inserting directly. Uses the service role on the server
// so RLS-protected writes never depend on the caller's session having INSERT
// rights; the actor is taken from the authenticated user when present.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SystemEventInput } from "../types";

// Soft list of canonical names. Producers may emit anything (free-form is by
// design) but unknown names get a server-side warning so registry drift is
// visible during development.
const KNOWN: ReadonlySet<string> = new Set([
  "quote.created","quote.sent","quote.accepted","quote.declined","quote.deleted",
  "job.created","job.scheduled","job.started","job.completed","job.deleted",
  "deposit.received",
  "invoice.issued","invoice.payment_received","invoice.paid",
  "document.uploaded","document.extracted","document.committed",
  "customer.created","customer.deleted",
  "message.sent","message.received",
  "supplier.contacted","supplier.added",
  "employee.added","property.updated",
  "lead.created","lead.stage_changed","lead.deleted",
  "ip_item.promoted_to_service","material.ordered",
  "system.boot","system.error",
]);

function validate(input: SystemEventInput) {
  if (!input?.name) throw new Error("emit: event name is required");
  if (!input?.pillar) throw new Error("emit: pillar is required");
  if (!KNOWN.has(input.name)) {
    console.warn(`[steward] unknown event name '${input.name}' (pillar=${input.pillar})`);
  }
  return input;
}

export const emitSystemEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validate)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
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

/**
 * Batch insert — preferred for any commit that produces several events
 * (e.g. document-intake commit fan-out). One round trip instead of N.
 */
export const emitSystemEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { events: SystemEventInput[] }) => {
    if (!Array.isArray(input?.events) || input.events.length === 0) {
      throw new Error("emitSystemEvents: events[] required");
    }
    input.events.forEach(validate);
    return input;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rows = data.events.map((e) => ({
      name: e.name, pillar: e.pillar, actor_user_id: context.userId ?? null,
      cell_kind: e.cellKind ?? null, cell_id: e.cellId ?? null,
      payload: e.payload ?? {},
      occurred_at: e.occurredAt ?? new Date().toISOString(),
    }));
    const { error, data: out } = await supabaseAdmin
      .from("system_events").insert(rows).select("id");
    if (error) throw error;
    return { ids: (out ?? []).map((r) => r.id), count: out?.length ?? 0 };
  });
