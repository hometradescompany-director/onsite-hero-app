// Steward read of message envelopes and their receipts. Staff only, through
// the caller's own access to the event spine; nothing privileged.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  MESSAGE_CELL_KIND,
  MESSAGE_SPINE_EVENT_NAMES,
  projectMessageReceipts,
  type MessageSpineRow,
} from "./message-ledger";

export const listMessageReceipts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("system_events")
      .select("id,name,cell_id,occurred_at,dedup_key,payload")
      .in("name", [...MESSAGE_SPINE_EVENT_NAMES])
      .eq("cell_kind", MESSAGE_CELL_KIND)
      .order("occurred_at", { ascending: false })
      .order("id", { ascending: true })
      .limit(400);
    if (error) throw new Error("Message receipts are unavailable");
    const rows: MessageSpineRow[] = (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      cellId: row.cell_id ?? "",
      occurredAt: row.occurred_at,
      dedupKey: row.dedup_key ?? "",
      payload: (row.payload ?? {}) as Record<string, unknown>,
    }));
    const empty = { attesterRef: null, evidenceRef: null, atMs: null };
    return {
      messages: projectMessageReceipts(rows).slice(0, 50).map((view) => ({
        envelopeEventId: view.envelopeEventId,
        id: view.envelope.id,
        actorRef: view.envelope.actorRef,
        recipientRef: view.envelope.recipientRef,
        purpose: view.envelope.purpose,
        priority: view.envelope.priority,
        issuedAtMs: view.envelope.issuedAtMs,
        expiresAtMs: view.envelope.expiresAtMs,
        receipts: {
          accepted: view.receipts.accepted ? pick(view.receipts.accepted) : empty,
          delivered: view.receipts.delivered ? pick(view.receipts.delivered) : empty,
          observed: view.receipts.observed ? pick(view.receipts.observed) : empty,
          acted: view.receipts.acted ? pick(view.receipts.acted) : empty,
        },
      })),
    };
  });

function pick(receipt: { attesterRef: string; evidenceRef: string; atMs: number }) {
  return { attesterRef: receipt.attesterRef, evidenceRef: receipt.evidenceRef, atMs: receipt.atMs };
}
