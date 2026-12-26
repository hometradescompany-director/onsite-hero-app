// Engineering reports from the Home Trades mailbox -> the existing event spine.
// Server-only, and reached only after intake has verified the caller and the
// mailbox. Stores structured facts and an opaque receipt; never the email.
import { ENGINEERING_EVENT, type EngineeringSignal } from "./policy";

const dedupKey = (receipt: string) => `engineering-signal:${receipt}`;

/** Which of these receipts the spine already holds. */
export async function recordedSignals(receipts: string[]): Promise<string[]> {
  if (!receipts.length) return [];
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("system_events")
    .select("dedup_key")
    .in("dedup_key", receipts.map(dedupKey));
  if (error) throw new Error("Recorded reports could not be read.");
  const held = new Set((data ?? []).map((r) => r.dedup_key));
  return receipts.filter((r) => held.has(dedupKey(r)));
}

/** Appends one report. "duplicate" only when the spine provably holds it already. */
export async function recordSignal(
  e: { receipt: string; signal: EngineeringSignal; occurredAt: string | null },
  actorUserId: string,
): Promise<"created" | "duplicate"> {
  const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
  const inserted = await adminEmitEvents(
    {
      name: ENGINEERING_EVENT,
      pillar: "intelligence",
      cellKind: "repository",
      payload: {
        source: "gmail",
        source_receipt: e.receipt,
        kind: e.signal.kind,
        repository: e.signal.repository,
        reference: e.signal.reference,
        outcome: e.signal.outcome,
        // The sender line of an email can be forged; this is a report, not a verified fact.
        provenance: "email_header_unverified",
        intake: "operator_approved",
      },
      ...(e.occurredAt ? { occurredAt: e.occurredAt } : {}),
      dedupKey: dedupKey(e.receipt),
    },
    { actorUserId },
  );
  if (inserted > 0) return "created";
  if ((await recordedSignals([e.receipt])).length) return "duplicate";
  throw new Error("The report could not be saved.");
}
