// Communication import — bulk + single-message paths.
// Both backfill (file import) and live (Twilio webhook) flow through
// importCommunications, so dedup and event emission stay in one place.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ParsedMessage } from "../types";
import { dedupHash } from "./dedup";
import { autoParse, handlesMatch } from "./parsers";
import { linkCommunicationToEvidence } from "./linker";

interface ImportInput {
  customerId: string | null;       // null = auto-resolve by handle
  source: string;                  // 'sms_backup_restore' | 'imazing' | 'twilio' | ...
  fileName?: string;
  fileText?: string;               // raw export contents
  ownPhone?: string;               // helps detect outbound for csv
  messages?: ParsedMessage[];      // direct parsed input (twilio webhook)
  channelDefault?: ParsedMessage["channel"];
  runLinker?: boolean;             // default true
}

export const importCommunications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: ImportInput) => d)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    let parsed: ParsedMessage[] = data.messages ?? [];
    if (!parsed.length && data.fileText) {
      parsed = autoParse(data.fileName ?? "", data.fileText, data.ownPhone);
    }
    if (!parsed.length) return { inserted: 0, skipped: 0, total: 0, linked: 0 };

    // Resolve customer & filter by handle if customerId is given.
    let customer: { id: string; name: string; phone: string | null; email: string | null } | null = null;
    if (data.customerId) {
      const { data: c } = await supabase.from("customers")
        .select("id,name,phone,email").eq("id", data.customerId).maybeSingle();
      if (c) customer = c as any;
    }

    if (customer) {
      // Filter to messages whose handle matches the customer phone/email.
      parsed = parsed.filter((m) =>
        handlesMatch(m.contact_handle, customer!.phone) ||
        handlesMatch(m.contact_handle, customer!.email)
      );
    }

    // Resolve primary property for stamping (best-effort).
    let propertyId: string | null = null;
    if (customer) {
      const { data: cp } = await supabase.from("customer_properties")
        .select("property_id,is_primary").eq("customer_id", customer.id)
        .order("is_primary", { ascending: false }).limit(1).maybeSingle();
      propertyId = (cp?.property_id as string | undefined) ?? null;
    }

    const rows = parsed.map((m) => ({
      customer_id: customer?.id ?? null,
      property_id: propertyId,
      job_id: null,
      channel: m.channel,
      direction: m.direction,
      contact_handle: m.contact_handle,
      body: m.body ?? "",
      occurred_at: m.occurred_at,
      source: data.source,
      external_id: m.external_id ?? null,
      dedup_hash: dedupHash(m, data.source),
      attachments: m.attachments ?? [],
      raw: m.raw ?? null,
      created_by: userId,
    }));

    // Insert with ON CONFLICT DO NOTHING via upsert on dedup_hash.
    const { data: inserted, error } = await supabase
      .from("communications")
      .upsert(rows, { onConflict: "dedup_hash", ignoreDuplicates: true })
      .select("id,occurred_at,direction,body");
    if (error) throw error;
    const insertedCount = inserted?.length ?? 0;

    // Watermark.
    if (customer && parsed.length) {
      const latest = parsed.reduce((a, b) => (a.occurred_at > b.occurred_at ? a : b));
      const ch = parsed[0].channel;
      await supabase.from("communication_sync_state").upsert({
        customer_id: customer.id,
        channel: ch,
        source: data.source,
        last_occurred_at: latest.occurred_at,
        last_external_id: latest.external_id ?? null,
        imported_count: insertedCount,
      });
    }

    // Heuristic linker — best effort.
    let linkedCount = 0;
    if ((data.runLinker ?? true) && customer && insertedCount) {
      for (const row of inserted ?? []) {
        try {
          const n = await runLinker(supabase, customer.id, row);
          linkedCount += n;
        } catch { /* keep going */ }
      }
    }

    // Steward events.
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const events: any[] = [{
        name: "communication.batch.imported", pillar: "communications",
        actor_user_id: userId,
        cell_kind: "customer", cell_id: customer?.id ?? null,
        payload: { source: data.source, total: rows.length, inserted: insertedCount, linked: linkedCount },
        occurred_at: new Date().toISOString(),
      }];
      // One canonical event per inserted message so the timeline can pick them up.
      for (const r of inserted ?? []) {
        events.push({
          name: r.direction === "outbound" ? "communication.sms.sent" : "communication.sms.received",
          pillar: "communications", actor_user_id: userId,
          cell_kind: "customer", cell_id: customer?.id ?? null,
          payload: { communication_id: r.id, source: data.source },
          occurred_at: r.occurred_at,
        });
      }
      await supabaseAdmin.from("system_events").insert(events);
    } catch { /* best-effort */ }

    return {
      total: rows.length,
      inserted: insertedCount,
      skipped: rows.length - insertedCount,
      linked: linkedCount,
    };
  });

async function runLinker(supabase: any, customerId: string, row: any): Promise<number> {
  return linkCommunicationToEvidence(supabase, customerId, row);
}
