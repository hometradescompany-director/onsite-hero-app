export interface PilotDbCounters {
  commits: number | null;
  rollbacks: number | null;
  tup_returned: number | null;
  tup_fetched: number | null;
  tup_inserted: number | null;
  tup_updated: number | null;
  tup_deleted: number | null;
  numbackends: number | null;
  stats_reset: string | null;
}

export interface PilotSystemEventsTable {
  seq_scan: number | null;
  idx_scan: number | null;
  n_tup_ins: number | null;
  n_tup_upd: number | null;
  n_tup_del: number | null;
}

export interface PilotFeedStatementCalls {
  calls: number | null;
  total_exec_time_ms: number | null;
}

export interface PilotRunCredits {
  database: number | null;
  functions: number | null;
  network: number | null;
  storage: number | null;
  realtime: number | null;
  total: number | null;
  database_instance_hours: number | null;
  note: string;
}

export interface PilotWindow {
  start: string | null;
  end: string | null;
  label: string;
}

export interface PilotMeasurement {
  id: string;
  occurredAt: string;
  recordedBy: string;
  source: string;
  window: PilotWindow;
  dbCounters: PilotDbCounters | null;
  systemEventsTable: PilotSystemEventsTable | null;
  feedStatementCalls: PilotFeedStatementCalls | null;
  runCredits: PilotRunCredits | null;
}

export interface PilotActivityPoint {
  id: string;
  occurredAt: string;
  label: string;
  recordedBy: string;
  feedReadsDelta: number | null;
  commitsDelta: number | null;
  rowsReadDelta: number | null;
  rowsWrittenDelta: number | null;
  activeConnections: number | null;
}

export interface PilotCreditPoint {
  id: string;
  occurredAt: string;
  label: string;
  windowLabel: string;
  recordedBy: string;
  database: number | null;
  functions: number | null;
  network: number | null;
  storage: number | null;
  realtime: number | null;
  total: number | null;
  note: string;
}

function delta(curr: number | null | undefined, prev: number | null | undefined): number | null {
  if (curr == null || prev == null) return null;
  const diff = curr - prev;
  return diff >= 0 ? diff : null;
}

function shortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function computeActivitySeries(measurements: PilotMeasurement[]): PilotActivityPoint[] {
  return measurements.map((m, idx) => {
    const prev = idx > 0 ? measurements[idx - 1] : undefined;
    const c = m.dbCounters;
    const p = prev?.dbCounters;
    const rowsWrittenCurr =
      c && c.tup_inserted != null && c.tup_updated != null && c.tup_deleted != null
        ? c.tup_inserted + c.tup_updated + c.tup_deleted
        : null;
    const rowsWrittenPrev =
      p && p.tup_inserted != null && p.tup_updated != null && p.tup_deleted != null
        ? p.tup_inserted + p.tup_updated + p.tup_deleted
        : null;

    const resetChanged = c?.stats_reset !== p?.stats_reset;
    return {
      id: m.id,
      occurredAt: m.occurredAt,
      label: m.window.label || shortTime(m.occurredAt),
      recordedBy: m.recordedBy,
      feedReadsDelta: resetChanged ? null : delta(m.feedStatementCalls?.calls, prev?.feedStatementCalls?.calls),
      commitsDelta: resetChanged ? null : delta(c?.commits, p?.commits),
      rowsReadDelta: resetChanged ? null : delta(c?.tup_fetched, p?.tup_fetched),
      rowsWrittenDelta: resetChanged ? null : delta(rowsWrittenCurr, rowsWrittenPrev),
      activeConnections: c?.numbackends ?? null,
    };
  });
}

export function computeCreditSeries(measurements: PilotMeasurement[]): PilotCreditPoint[] {
  return measurements.map((m) => ({
    id: m.id,
    occurredAt: m.occurredAt,
    label: m.window.label || shortTime(m.occurredAt),
    windowLabel:
      m.window.start && m.window.end
        ? `${shortTime(m.window.start)} – ${shortTime(m.window.end)}`
        : m.window.label || "No window recorded",
    recordedBy: m.recordedBy,
    database: m.runCredits?.database ?? null,
    functions: m.runCredits?.functions ?? null,
    network: m.runCredits?.network ?? null,
    storage: m.runCredits?.storage ?? null,
    realtime: m.runCredits?.realtime ?? null,
    total: m.runCredits?.total ?? null,
    note: m.runCredits?.note || "requested credits, not savings",
  }));
}