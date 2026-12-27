// Engineering reports from the Home Trades mailbox -> the existing event spine.
// Server-only, and reached only after intake has verified the caller and the
// mailbox. Stores structured facts and an opaque receipt; never the email.
import { ENGINEERING_EVENT, type EngineeringSignal } from "./policy";
import { RECORDED_PAGE, toRecordedReport, type RecordedReport, type RecordedResult } from "./recorded";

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

type ReadResult = { data: unknown; error: unknown; count?: number | null };
type Ordered = { order(col: string, o: { ascending: boolean }): Ordered; range(a: number, b: number): PromiseLike<ReadResult> };
/** The slice of the caller's own database client the recorded-reports reader uses. */
export interface RecordedDb {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<ReadResult>;
  from(table: "system_events"): {
    select(cols: string, o: { count: "exact" }): { eq(col: string, v: string): Ordered };
  };
}

/**
 * One page of recorded reports, newest first, read with the caller's own access.
 * An explicit, error-free staff check comes first; anything else refuses before any read.
 */
export async function listRecorded(db: RecordedDb, userId: unknown, offset: number): Promise<RecordedResult> {
  const refused: RecordedResult = { ok: false, title: "Recorded reports are for staff only." };
  if (typeof userId !== "string" || !userId) return refused;
  try {
    const staff = await db.rpc("is_staff", { _user_id: userId });
    if (staff.error || staff.data !== true) return refused;
  } catch {
    return refused;
  }
  const { data, error, count } = await db
    .from("system_events")
    .select("id, payload, occurred_at, created_at", { count: "exact" })
    .eq("name", ENGINEERING_EVENT)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + RECORDED_PAGE - 1);
  if (error || !Array.isArray(data)) return { ok: false, title: "Recorded reports could not be read." };
  const reports = data.map(toRecordedReport).filter((r): r is RecordedReport => r !== null);
  const total = typeof count === "number" ? count : offset + data.length;
  const end = offset + data.length;
  return { ok: true, reports, total, unreadable: data.length - reports.length, nextOffset: data.length && end < total ? end : null };
}
