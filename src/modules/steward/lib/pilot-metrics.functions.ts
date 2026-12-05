import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireCloudAdmin } from "@/modules/cloud/lib/console.server";
import type {
  PilotDbCounters,
  PilotFeedStatementCalls,
  PilotMeasurement,
  PilotRunCredits,
  PilotSystemEventsTable,
  PilotWindow,
} from "./pilot-metrics";

const PILOT_EVENT_NAME = "steward.pilot.measured";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function asNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asStr(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== "" ? v : null;
}

function parseMeasurement(row: {
  id: string;
  occurred_at: string;
  actor_user_id: string | null;
  payload: unknown;
}): PilotMeasurement {
  const p = asRecord(row.payload) ?? {};
  const w = asRecord(p["window"]);
  const db = asRecord(p["db_counters"]);
  const tbl = asRecord(p["system_events_table"]);
  const stmt = asRecord(p["feed_statement_calls"]);
  const credits = asRecord(p["run_credits_by_meter"]);

  const windowObj: PilotWindow = {
    start: asStr(w?.["start"]),
    end: asStr(w?.["end"]),
    label: asStr(w?.["label"]) ?? "",
  };

  const dbCounters: PilotDbCounters | null = db
    ? {
        commits: asNum(db["commits"]),
        rollbacks: asNum(db["rollbacks"]),
        tup_returned: asNum(db["tup_returned"]),
        tup_fetched: asNum(db["tup_fetched"]),
        tup_inserted: asNum(db["tup_inserted"]),
        tup_updated: asNum(db["tup_updated"]),
        tup_deleted: asNum(db["tup_deleted"]),
        numbackends: asNum(db["numbackends"]),
        stats_reset: asStr(db["stats_reset"]),
      }
    : null;

  const systemEventsTable: PilotSystemEventsTable | null = tbl
    ? {
        seq_scan: asNum(tbl["seq_scan"]),
        idx_scan: asNum(tbl["idx_scan"]),
        n_tup_ins: asNum(tbl["n_tup_ins"]),
        n_tup_upd: asNum(tbl["n_tup_upd"]),
        n_tup_del: asNum(tbl["n_tup_del"]),
      }
    : null;

  const feedStatementCalls: PilotFeedStatementCalls | null = stmt
    ? {
        calls: asNum(stmt["calls"]),
        total_exec_time_ms: asNum(stmt["total_exec_time_ms"]),
      }
    : null;

  const runCredits: PilotRunCredits | null = credits
    ? {
        database: asNum(credits["database"]),
        functions: asNum(credits["functions"]),
        network: asNum(credits["network"]),
        storage: asNum(credits["storage"]),
        realtime: asNum(credits["realtime"]),
        total: asNum(credits["total"]),
        database_instance_hours: asNum(credits["database_instance_hours"]),
        note: asStr(credits["note"]) ?? "requested credits, not savings",
      }
    : null;

  return {
    id: row.id,
    occurredAt: row.occurred_at,
    recordedBy: asStr(p["recorded_by"]) ?? row.actor_user_id ?? "system",
    source: asStr(p["source"]) ?? "unknown",
    window: windowObj,
    dbCounters,
    systemEventsTable,
    feedStatementCalls,
    runCredits,
  };
}

export const getStewardPilotMeasurements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ measurements: PilotMeasurement[] }> => {
    await requireCloudAdmin(context.supabase, context.userId);

    const { data, error } = await context.supabase
      .from("system_events")
      .select("id, occurred_at, actor_user_id, payload")
      .eq("name", PILOT_EVENT_NAME)
      .order("occurred_at", { ascending: true })
      .limit(200);

    if (error) throw new Error(error.message);
    return {
      measurements: (data ?? []).map((row) => parseMeasurement(row)),
    };
  });

export interface RecordPilotMeasurementInput {
  label?: string;
  windowStart?: string;
  windowEnd?: string;
  runCredits?: {
    database?: number | null;
    functions?: number | null;
    network?: number | null;
    storage?: number | null;
    realtime?: number | null;
    database_instance_hours?: number | null;
  } | null;
}

export const recordStewardPilotMeasurement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: RecordPilotMeasurementInput) => input)
  .handler(async ({ data, context }): Promise<{ measurement: PilotMeasurement }> => {
    await requireCloudAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: snap, error: snapErr } = await supabaseAdmin.rpc("steward_pilot_db_snapshot");
    if (snapErr) throw new Error(snapErr.message);
    const snapObj = asRecord(snap) ?? {};

    const nowIso = new Date().toISOString();
    const actorLabel =
      typeof context.claims?.email === "string" && context.claims.email
        ? context.claims.email
        : context.userId;

    const rc = data.runCredits ?? null;
    const hasAnyCredit =
      rc !== null &&
      [rc.database, rc.functions, rc.network, rc.storage, rc.realtime].some(
        (v) => typeof v === "number" && Number.isFinite(v),
      );

    const creditParts = hasAnyCredit
      ? [rc.database, rc.functions, rc.network, rc.storage, rc.realtime].filter(
          (v): v is number => typeof v === "number" && Number.isFinite(v),
        )
      : [];
    const totalCredits =
      creditParts.length > 0 ? Number(creditParts.reduce((a, b) => a + b, 0).toFixed(9)) : null;

    const payload = {
      window: {
        start: data.windowStart?.trim() || null,
        end: data.windowEnd?.trim() || nowIso,
        label: data.label?.trim() || `Snapshot (${new Date(nowIso).toLocaleDateString()})`,
      },
      db_counters: snapObj["db_counters"] ?? null,
      system_events_table: snapObj["system_events_table"] ?? null,
      feed_statement_calls: snapObj["feed_statement_calls"] ?? null,
      run_credits_by_meter: hasAnyCredit
        ? {
            database: rc.database ?? null,
            functions: rc.functions ?? null,
            network: rc.network ?? null,
            storage: rc.storage ?? null,
            realtime: rc.realtime ?? null,
            total: totalCredits,
            database_instance_hours: rc.database_instance_hours ?? null,
            note: "requested credits, not savings",
          }
        : null,
      source: "steward-pilot-dashboard",
      recorded_by: actorLabel,
    };

    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from("system_events")
      .insert({
        name: PILOT_EVENT_NAME,
        pillar: "steward",
        actor_user_id: context.userId,
        cell_kind: "steward_pilot",
        cell_id: "steward-mini-feed",
        payload,
        occurred_at: nowIso,
      })
      .select("id, occurred_at, actor_user_id, payload")
      .single();

    if (insertErr || !inserted) {
      throw new Error(insertErr?.message ?? "Could not record measurement.");
    }
    return { measurement: parseMeasurement(inserted) };
  });