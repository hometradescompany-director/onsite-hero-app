/** Minimal in-memory stand-in for the tables this module touches. */
export interface FakeDb {
  tables: Record<string, any[]>;
  from: (table: string) => any;
}

let seq = 0;
function nextId(): string {
  seq += 1;
  const n = String(seq).padStart(12, "0");
  return `00000000-0000-4000-8000-${n}`;
}

export function createFakeDb(): FakeDb {
  const tables: Record<string, any[]> = {
    integration_inbound_events: [],
    integration_outbox: [],
    integration_outbox_attempts: [],
    system_events: [],
  };

  function query(table: string) {
    const filters: Array<(row: any) => boolean> = [];
    let pendingUpdate: Record<string, unknown> | null = null;
    let pendingInsert: Record<string, unknown> | null = null;
    let sortKey: string | null = null;
    let ascending = true;
    let limit: number | null = null;

    const rows = () => {
      let out = tables[table]!.filter((row) => filters.every((f) => f(row)));
      if (sortKey) {
        const key = sortKey;
        out = [...out].sort((a, b) =>
          ascending ? String(a[key]).localeCompare(String(b[key])) : String(b[key]).localeCompare(String(a[key])),
        );
      }
      if (limit !== null) out = out.slice(0, limit);
      return out;
    };

    const apply = () => {
      if (pendingInsert) {
        const row: Record<string, any> = {
          id: nextId(),
          delivery_id: nextId(),
          status: "pending",
          attempt_count: 0,
          max_attempts: 8,
          next_attempt_at: new Date(0).toISOString(),
          claimed_at: null,
          ...pendingInsert,
        };
        const uniqueKey = row["dedup_key"];
        if (uniqueKey && tables[table]!.some((r) => r["dedup_key"] === uniqueKey)) {
          return { rows: [], error: { message: "duplicate key" } };
        }
        tables[table]!.push(row);
        return { rows: [row], error: null };
      }
      if (pendingUpdate) {
        const matched = rows();
        for (const row of matched) Object.assign(row, pendingUpdate);
        return { rows: matched, error: null };
      }
      return { rows: rows(), error: null };
    };

    const builder: any = {
      select: () => builder,
      eq: (col: string, value: unknown) => {
        filters.push((row) => row[col] === value);
        return builder;
      },
      in: (col: string, values: unknown[]) => {
        filters.push((row) => values.includes(row[col]));
        return builder;
      },
      gte: (col: string, value: string) => {
        filters.push((row) => String(row[col]) >= String(value));
        return builder;
      },
      lte: (col: string, value: string) => {
        filters.push((row) => String(row[col]) <= String(value));
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        sortKey = col;
        ascending = opts?.ascending !== false;
        return builder;
      },
      limit: (n: number) => {
        limit = n;
        return builder;
      },
      insert: (values: Record<string, unknown>) => {
        pendingInsert = values;
        return builder;
      },
      update: (values: Record<string, unknown>) => {
        pendingUpdate = values;
        return builder;
      },
      maybeSingle: async () => {
        const result = apply();
        return { data: result.rows[0] ?? null, error: result.error };
      },
      single: async () => {
        const result = apply();
        return { data: result.rows[0] ?? null, error: result.error ?? (result.rows[0] ? null : { message: "no rows" }) };
      },
      then: (resolve: (value: { data: any[]; error: any }) => unknown) => {
        const result = apply();
        return Promise.resolve(resolve({ data: result.rows, error: result.error }));
      },
    };
    return builder;
  }

  return { tables, from: (table: string) => query(table) };
}
