// Spine-backed store for the message ledger. SERVER ONLY.
//
// system_events has no insert policy for ordinary callers, so writes use the
// privileged client — only after the caller has passed the envelope or receipt
// verifier. The unique index `system_events_dedup_key_uniq` is what makes
// admission atomic and durable.
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ENVELOPE_ADMITTED_EVENT,
  MESSAGE_CELL_KIND,
  type MessageSpineInsert,
  type MessageSpineRow,
  type MessageSpineStore,
} from "./message-ledger";

const COLUMNS = "id,name,cell_id,occurred_at,dedup_key,payload";

interface RawRow {
  id: string;
  name: string;
  cell_id: string | null;
  occurred_at: string;
  dedup_key: string | null;
  payload: Record<string, unknown> | null;
}

export function toMessageSpineRow(row: RawRow): MessageSpineRow {
  return {
    id: row.id,
    name: row.name,
    cellId: row.cell_id ?? "",
    occurredAt: row.occurred_at,
    dedupKey: row.dedup_key ?? "",
    payload: row.payload ?? {},
  };
}

export function createSpineMessageStore(
  admin: SupabaseClient,
  actorUserId: string | null = null,
): MessageSpineStore {
  const table = () => (admin as any).from("system_events");
  return {
    async insertOnce(row: MessageSpineInsert) {
      const { data, error } = await table()
        .insert({
          name: row.name,
          pillar: "communications",
          actor_user_id: actorUserId,
          cell_kind: MESSAGE_CELL_KIND,
          cell_id: row.cellId,
          occurred_at: row.occurredAt,
          dedup_key: row.dedupKey,
          payload: row.payload,
        })
        .select(COLUMNS)
        .single();
      if (error) {
        if ((error as { code?: string }).code === "23505") return { inserted: false as const };
        throw new Error("Message spine write failed");
      }
      return { inserted: true as const, row: toMessageSpineRow(data as RawRow) };
    },
    async findByDedupKey(dedupKey: string) {
      const { data, error } = await table().select(COLUMNS).eq("dedup_key", dedupKey).maybeSingle();
      if (error) throw new Error("Message spine read failed");
      return data ? toMessageSpineRow(data as RawRow) : null;
    },
    async listAdmittedSince(recipientRef: string, sinceIso: string, limit: number) {
      // The Data API caps one response, so read in pages until `limit` is met.
      const pageSize = 500;
      const rows: MessageSpineRow[] = [];
      while (rows.length < limit) {
        const { data, error } = await table()
          .select(COLUMNS)
          .eq("name", ENVELOPE_ADMITTED_EVENT)
          .eq("cell_kind", MESSAGE_CELL_KIND)
          .eq("cell_id", recipientRef)
          .gte("occurred_at", sinceIso)
          .order("occurred_at", { ascending: false })
          .order("id", { ascending: true })
          .range(rows.length, rows.length + Math.min(pageSize, limit - rows.length) - 1);
        if (error) throw new Error("Message spine read failed");
        const page = ((data ?? []) as RawRow[]).map(toMessageSpineRow);
        rows.push(...page);
        if (page.length === 0) break;
      }
      return rows;
    },
  };
}

export async function loadSpineMessageStore(actorUserId: string | null = null): Promise<MessageSpineStore> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return createSpineMessageStore(supabaseAdmin as unknown as SupabaseClient, actorUserId);
}
