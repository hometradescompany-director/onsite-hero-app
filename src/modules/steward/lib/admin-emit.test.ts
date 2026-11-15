import { beforeEach, describe, expect, it, vi } from "vitest";

// Fake system_events table that behaves like Postgres with the real
// partial unique index `system_events_dedup_key_uniq ... WHERE dedup_key IS NOT NULL`:
// - plain inserts succeed; a duplicate non-null dedup_key fails the whole statement with 23505
// - upsert with onConflict: "dedup_key" fails (Postgres cannot infer a partial index)
const stored: Array<Record<string, unknown>> = [];
let failNext: { message: string; code?: string } | null = null;

function table() {
  return {
    insert(rows: Record<string, unknown> | Array<Record<string, unknown>>) {
      const list = Array.isArray(rows) ? rows : [rows];
      return {
        async select() {
          if (failNext) {
            const error = failNext;
            failNext = null;
            return { data: null, error };
          }
          const keys = new Set(stored.map((r) => r.dedup_key).filter(Boolean));
          for (const r of list) {
            if (r.dedup_key && keys.has(r.dedup_key)) {
              return { data: null, error: { code: "23505", message: "duplicate key value" } };
            }
            if (r.dedup_key) keys.add(r.dedup_key);
          }
          stored.push(...list);
          return { data: list.map((_, i) => ({ id: String(stored.length + i) })), error: null };
        },
      };
    },
    upsert() {
      return {
        async select() {
          return {
            data: null,
            error: { code: "42P10", message: "there is no unique or exclusion constraint matching the ON CONFLICT specification" },
          };
        },
      };
    },
  };
}

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => table() },
}));

import { adminEmitEvents } from "./admin-emit";

beforeEach(() => {
  stored.length = 0;
  failNext = null;
});

describe("adminEmitEvents writes to the real system_events shape", () => {
  it("stores an event that has no dedup key (the key-save audit case)", async () => {
    const n = await adminEmitEvents(
      { name: "secret.provider_key.saved", pillar: "steward", cellId: "OPENAI_API_KEY", payload: { fingerprint: "sha256:0123456789abcdef" } },
      { actorUserId: "u1" },
    );
    expect(n).toBe(1);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ name: "secret.provider_key.saved", actor_user_id: "u1", cell_id: "OPENAI_API_KEY" });
  });

  it("stores a keyed event once and skips a retry with the same key", async () => {
    const e = { name: "document.committed", pillar: "operations" as const, dedupKey: "doc:1" };
    expect(await adminEmitEvents(e)).toBe(1);
    expect(await adminEmitEvents(e)).toBe(0);
    expect(stored).toHaveLength(1);
  });

  it("a duplicate key does not drop the other events in the same call", async () => {
    await adminEmitEvents({ name: "a.b", pillar: "steward", dedupKey: "k1" });
    const n = await adminEmitEvents([
      { name: "a.b", pillar: "steward", dedupKey: "k1" },
      { name: "a.c", pillar: "steward", dedupKey: "k2" },
      { name: "a.d", pillar: "steward" },
    ]);
    expect(n).toBe(2);
    expect(stored.map((r) => r.name).sort()).toEqual(["a.b", "a.c", "a.d"]);
  });

  it("a database failure returns 0 and never throws", async () => {
    failNext = { message: "boom" };
    await expect(adminEmitEvents({ name: "a.b", pillar: "steward" })).resolves.toBe(0);
  });
});
